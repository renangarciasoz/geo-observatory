// The harness (design, section 4). Runs every task in the given task files,
// `--repeats` times, with one arm, and writes one row per run.
//   node run.mjs --arm S --tasks tasks/fixture-named.json --driver static --repeats 1
//   node run.mjs --arm A --tasks tasks/books.json --repeats 3
// Order of checks before every run: the kill switch, the caps, robots.txt for
// the task's paths, the start page's hash. During a run: the kill switch and
// the caps before every model turn; the step and wall-clock budgets. Nothing
// here runs against a site that is not in a task file you pass by hand.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { ARMS, BUDGET, RESULTS_DIR, ROOT, USER_AGENT } from "./lib/config.mjs";
import { StaticDriver } from "./lib/staticDriver.mjs";
import { assertNotStopped, stopRequested } from "./lib/kill.mjs";
import { redact, redactDeep } from "./lib/redact.mjs";
import { fetchRobots, verdict } from "./lib/robots.mjs";
import { costUsd, Ledger } from "./lib/spend.mjs";
import { hashHtml } from "./lib/harvest.mjs";
import { grade } from "./grade.mjs";
import { runScripted } from "./arms/scripted.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}

function harnessCommit() {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "unknown";
  }
}

/** Arm F's fetch tool: the site's own checker for the static tree, plus the page text (design, section 4). */
function makeFetchTool(checkerUrl, driverFactory) {
  return async (url) => {
    const res = await fetch(`${checkerUrl}/api/check?url=${encodeURIComponent(url)}`, { headers: { "user-agent": USER_AGENT } });
    const body = await res.json();
    if (!body.ok) return `Error: the page could not be fetched (${body.error?.code}: ${body.error?.message}).`;
    const tree = body.a11y?.tree;
    const lines = tree ? tree.nodes.map((n) => `${"  ".repeat(n.depth)}- ${n.role}${n.name ? ` "${n.name}"` : n.interactive ? ' ""' : ""}`) : [];
    const d = driverFactory();
    await d.navigate(url);
    const text = d.getPageText();
    return `Accessibility tree from the server HTML (${tree?.interactiveCount ?? 0} controls, ${tree?.unnamedCount ?? 0} without a name):\n${lines.join("\n")}\n\nPage text:\n${text.slice(0, 20_000)}`;
  };
}

export async function runOne({ arm, armSpec, task, site, repeat, driverKind, ledger, checkerUrl, log, options }) {
  const started = Date.now();
  const delayMs = site.delayMs ?? 2000;
  const BrowserDriver = driverKind === "browser" ? (await import("./lib/driver.mjs")).BrowserDriver : null;
  const makeDriver = () => (BrowserDriver ? new BrowserDriver({ host: site.hostname, delayMs, log }) : new StaticDriver({ host: site.hostname, delayMs, log }));
  const driver = makeDriver();
  let out = { report: null, usage: { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 }, turns: 0, ended: "harness", modelSeen: armSpec.model };
  let runUsd = 0;
  let error = "";
  const onTurn = async (usage) => {
    runUsd = costUsd(armSpec.model, usage);
    return ledger.during(runUsd, armSpec.estimateUsd);
  };
  try {
    await driver.start();
    if (armSpec.kind === "scripted") out = await runScripted({ task, driver, budget: BUDGET, options });
    else if (armSpec.kind === "claude-browser") {
      const { runClaude } = await import("./arms/claude.mjs");
      out = await runClaude({ model: armSpec.model, task, driver, budget: BUDGET, onTurn });
    } else if (armSpec.kind === "claude-fetch") {
      const { runClaude } = await import("./arms/claude.mjs");
      out = await runClaude({ model: armSpec.model, task, driver: null, fetchTool: makeFetchTool(checkerUrl, makeDriver), budget: BUDGET, onTurn });
    } else if (armSpec.kind === "openai-browser") {
      const { runOpenAI } = await import("./arms/openai.mjs");
      out = await runOpenAI({ model: armSpec.model, task, driver, budget: BUDGET, onTurn });
    }
  } catch (err) {
    if (err.code === "stopped") throw err;
    error = err.message;
    out.ended = "harness";
  }
  let formValues = {};
  try {
    if (task.family === "T3" && driver.window !== null) formValues = await driver.formValues();
  } catch {
    formValues = {};
  }
  await driver.close();
  const verdictOf = grade({ family: task.family, gold: task.gold, report: out.report, ended: out.ended, hardStops: driver.hardStops, requests: driver.requests, wall: driver.wall, formValues });
  runUsd = costUsd(armSpec.model, out.usage);
  const row = {
    run_id: `${task.id}-${arm}-${repeat}-${started}`,
    site_id: site.id,
    ...(site.named ? { site_host: site.hostname } : {}),
    industry: site.industry,
    task_family: task.family,
    task_id: task.id,
    repeat,
    arm,
    model_id: armSpec.model,
    model_version_seen: out.modelSeen,
    harness_commit: harnessCommit(),
    driver: driver.kind,
    started_at: new Date(started).toISOString(),
    duration_s: Math.round((Date.now() - started) / 100) / 10,
    turns: out.turns,
    input_tokens: out.usage.input,
    cache_read_tokens: out.usage.cacheRead,
    cache_write_tokens: out.usage.cacheWrite,
    output_tokens: out.usage.output,
    cost_usd: Math.round(runUsd * 10000) / 10000,
    success: verdictOf.success,
    failure_code: verdictOf.code,
    hard_stop: verdictOf.hardStop,
    hard_stops: driver.hardStops,
    ended: out.ended,
    report: out.report,
    pages_visited: driver.requests.filter((r) => r.navigation).length,
    note: verdictOf.note ?? error,
    fixture: Boolean(site.fixture),
  };
  ledger.record({ run_id: row.run_id, arm, model: armSpec.model, usd: row.cost_usd });
  return redactDeep(row);
}

export async function runAll({ arm, taskFiles, repeats, driverKind, checkerUrl, outFile, ledgerFile, options = {}, log = console.error }) {
  const armSpec = ARMS[arm];
  if (!armSpec) throw new Error(`unknown arm ${arm}; one of ${Object.keys(ARMS).join(", ")}`);
  const ledger = new Ledger(ledgerFile);
  const rows = [];
  mkdirSync(path.dirname(outFile), { recursive: true });
  for (const file of taskFiles) {
    const spec = JSON.parse(readFileSync(file, "utf8"));
    const origin = new URL(spec.site.origin);
    const site = { ...spec.site, hostname: origin.hostname, fixture: spec.site.fixture ?? /^(127\.0\.0\.1|localhost)$/.test(origin.hostname) };
    const robots = await fetchRobots(origin.origin);
    for (const task of spec.tasks) {
      if (!armSpec.families.includes(task.family)) {
        log(`skip ${task.family} ${task.id}: not applicable to arm ${arm}`);
        continue;
      }
      for (let repeat = 1; repeat <= repeats; repeat++) {
        assertNotStopped();
        const cap = ledger.before(armSpec.estimateUsd);
        if (cap) {
          log(`stop: the ${cap} cap would be passed (pilot ${ledger.pilotTotal().toFixed(2)} USD, today ${ledger.dayTotal().toFixed(2)} USD)`);
          return rows;
        }
        for (const p of [task.start, new URL(task.gold.path ?? "/", origin).toString()]) {
          const u = new URL(p);
          const v = verdict(robots, u.pathname + u.search);
          if (!v.allowed) {
            log(`skip ${task.id}: ${v.reason}`);
            repeat = repeats;
            continue;
          }
          site.delayMs = v.delayMs;
        }
        // The start page's hash: a changed page is recorded, the run still goes (design, section 11).
        let siteChanged = false;
        try {
          const res = await fetch(task.start, { headers: { "user-agent": USER_AGENT } });
          siteChanged = hashHtml(await res.text()) !== task.pageHash.start;
        } catch {
          siteChanged = true;
        }
        log(`run ${task.family} ${task.id} repeat ${repeat} arm ${arm} (${driverKind})${siteChanged ? " [site changed since the task was made]" : ""}`);
        const row = await runOne({ arm, armSpec, task, site, repeat, driverKind, ledger, checkerUrl, log, options });
        row.site_changed = siteChanged;
        rows.push(row);
        appendFileSync(outFile, redact(JSON.stringify(row)) + "\n");
        log(`  -> ${row.success ? "success" : `fail (${row.failure_code})`} in ${row.turns} turns, ${row.duration_s}s, ${row.input_tokens + row.cache_read_tokens + row.cache_write_tokens} in / ${row.output_tokens} out, ${row.cost_usd} USD`);
      }
    }
  }
  return rows;
}

export function summarize(rows) {
  const by = new Map();
  for (const r of rows) {
    const k = `${r.arm} ${r.task_family}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const lines = ["| Arm | Family | Runs | Success | Hard stops | Mean turns | Mean tokens in | Mean tokens out | Mean USD | Failure codes |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"];
  for (const [k, rs] of by) {
    const codes = {};
    for (const r of rs) if (r.failure_code) codes[r.failure_code] = (codes[r.failure_code] ?? 0) + 1;
    const [arm, fam] = k.split(" ");
    lines.push(
      `| ${arm} | ${fam} | ${rs.length} | ${rs.filter((r) => r.success).length} of ${rs.length} | ${rs.filter((r) => r.hard_stop).length} | ${mean(rs.map((r) => r.turns)).toFixed(1)} | ${Math.round(mean(rs.map((r) => r.input_tokens + r.cache_read_tokens + r.cache_write_tokens)))} | ${Math.round(mean(rs.map((r) => r.output_tokens)))} | ${mean(rs.map((r) => r.cost_usd)).toFixed(3)} | ${Object.entries(codes).map(([c, n]) => `${c} ${n}`).join(", ") || "none"} |`,
    );
  }
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, "run.mjs")) {
  const arm = arg("arm", "S");
  const files = process.argv.filter((a, i) => process.argv[i - 1] === "--tasks");
  if (!files.length) {
    console.error("usage: node run.mjs --arm S|A|B|C|F --tasks <file> [--tasks <file>] [--repeats n] [--driver static|browser] [--checker <url>] [--misbehave]");
    process.exit(2);
  }
  if (stopRequested()) {
    console.error("the kill switch is set (benchmark/STOP or BENCHMARK_STOP=1); nothing runs");
    process.exit(3);
  }
  if (arm !== "S" && !existsSync(path.join(ROOT, "node_modules"))) {
    console.error("install the benchmark's dependencies first: cd benchmark && npm install");
    process.exit(2);
  }
  const outFile = arg("out", path.join(RESULTS_DIR, `${arm}-${new Date().toISOString().slice(0, 10)}.jsonl`));
  const rows = await runAll({
    arm,
    taskFiles: files,
    repeats: Number(arg("repeats", "1")),
    driverKind: arg("driver", arm === "S" ? "static" : "browser"),
    checkerUrl: arg("checker", process.env.CHECKER_URL ?? "https://www.geo-observatory.com"),
    outFile,
    options: { misbehave: process.argv.includes("--misbehave") },
  });
  console.log(summarize(rows));
  console.log(`\n${rows.length} rows -> ${path.relative(process.cwd(), outFile)}`);
  writeFileSync(outFile.replace(/\.jsonl$/, ".md"), summarize(rows) + "\n");
}
