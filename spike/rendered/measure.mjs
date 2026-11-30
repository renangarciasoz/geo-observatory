// Measures a running variant: waits for its port, then N checks per URL, the
// first request apart (the cold start), p50 and p95 of the rest, the error
// rate with the error bodies, the peak process memory the variant reports,
// and the bundle size of the slim Chromium dependencies. A variant whose
// every run fails is printed as INVALID, not as timings: a measurement where
// every run errors is not a measurement (ADR 0028).
//   node measure.mjs --base http://127.0.0.1:8788 --label "A function, warm" --urls urls.txt --runs 10
//   node measure.mjs --bundle          (sizes of node_modules/@sparticuz/chromium and playwright-core)
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};

function dirSize(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSize(p);
    else total += statSync(p).size;
  }
  return total;
}

if (process.argv.includes("--bundle")) {
  const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
  for (const pkg of ["@sparticuz/chromium", "playwright-core", "axe-core", "playwright"]) {
    try {
      console.log(`${pkg.padEnd(24)} ${mb(dirSize(path.join(here, "node_modules", pkg)))} on disk (the Chromium archive inside @sparticuz/chromium is compressed; it is unpacked at first launch)`);
    } catch {
      console.log(`${pkg.padEnd(24)} not installed`);
    }
  }
  process.exit(0);
}

const base = arg("base", "http://127.0.0.1:8788").replace(/\/$/, "");
const label = arg("label", base);
const runs = Number(arg("runs", "10"));
const urls = readFileSync(arg("urls", path.join(here, "urls.txt")), "utf8")
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"));
const token = process.env.RENDER_TOKEN ?? "";
const isFunction = base.includes(":8788");
const endpoint = isFunction ? `${base}/` : `${base}/render`;
const health = isFunction ? `${base}/healthz` : `${base}/healthz`;

// Wait for the variant to answer before the first timed request, up to two minutes.
const waitStart = Date.now();
for (;;) {
  try {
    const res = await fetch(health);
    if (res.ok) {
      const body = await res.json().catch(() => ({}));
      process.stderr.write(`${label}: up after ${Date.now() - waitStart} ms${body.launcher ? ` (${body.launcher})` : ""}\n`);
      if (body.launcher && /not representative/.test(body.launcher)) process.stderr.write(`${label}: WARNING ${body.launcher}\n`);
      break;
    }
  } catch {
    // not up yet
  }
  if (Date.now() - waitStart > 120_000) {
    console.error(`${label}: nothing answered at ${health} within 120 s. Start the variant in another terminal first.`);
    process.exit(2);
  }
  await new Promise((r) => setTimeout(r, 1000));
}

const pct = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};

const rows = [];
const errorBodies = new Map();
for (const url of urls) {
  const times = [];
  let cold = null;
  let errors = 0;
  let rss = 0;
  for (let i = 0; i < runs; i += 1) {
    const started = Date.now();
    let status = 0;
    let body = "";
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ url }) });
      status = res.status;
      body = await res.text();
      rss = Math.max(rss, Number(res.headers.get("x-rss-mb") ?? 0));
    } catch (err) {
      status = 0;
      body = `${err.name}: ${err.message}`;
    }
    const ms = Date.now() - started;
    if (status !== 200) {
      errors += 1;
      const key = `${status} ${body.slice(0, 300)}`;
      errorBodies.set(key, (errorBodies.get(key) ?? 0) + 1);
      process.stderr.write(`${label} ${url} run ${i + 1}/${runs} ${status} ${ms}ms\n  ${body.slice(0, 300)}\n`);
    } else {
      process.stderr.write(`${label} ${url} run ${i + 1}/${runs} ${status} ${ms}ms\n`);
    }
    if (i === 0) cold = ms;
    else times.push(ms);
    // Stay under the rate limit of 3 per minute per address when measuring a real deployment; locally the limit is the same code, so wait.
    if (process.env.RESPECT_RATE === "1") await new Promise((r) => setTimeout(r, 21_000));
  }
  rows.push({ url, cold, p50: pct(times, 50), p95: pct(times, 95), errors, rss });
}

const totalRuns = rows.length * runs;
const totalErrors = rows.reduce((a, r) => a + r.errors, 0);
if (totalErrors === totalRuns) {
  console.log(`\nINVALID: all ${totalRuns} runs failed for "${label}". No timings; the errors were:`);
  for (const [k, n] of errorBodies) console.log(`  ${n} x ${k}`);
  process.exit(1);
}

console.log(`\n| Variant | Page | First request (cold) | p50 | p95 | Errors of ${runs} | Peak RSS |`);
console.log("| --- | --- | --- | --- | --- | --- | --- |");
for (const r of rows) console.log(`| ${label} | ${r.url} | ${r.errors === runs ? "all failed" : `${r.cold} ms`} | ${r.p50 ?? "n/a"} ms | ${r.p95 ?? "n/a"} ms | ${r.errors} | ${r.rss ? `${r.rss} MB` : "n/a"} |`);
if (totalErrors) {
  console.log(`\nErrors seen (${totalErrors} of ${totalRuns}):`);
  for (const [k, n] of errorBodies) console.log(`  ${n} x ${k}`);
}
