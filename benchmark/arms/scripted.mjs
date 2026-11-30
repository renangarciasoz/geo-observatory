// Arm S: no model. A fixed procedure per task family that uses the same
// driver operations an agent would, so the driver, the hard stops and the
// grader can be run on fixtures and in tests without a key or a browser. It
// reads controls by name only, the way a tree-reading agent does, so it
// cannot find a link that has no name. Its results say nothing about any
// model; they say whether the harness works.
import { assertNotStopped } from "../lib/kill.mjs";

const EMPTY = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

function parseLines(text) {
  return [...text.matchAll(/^\s*(.+?) "(.*)" \[(ref_\d+)\]$/gm)].map((m) => ({ role: m[1], name: m[2], ref: m[3] }));
}

async function findT1(driver, task, budget) {
  const topic = words(task.gold.topic);
  const seen = new Set();
  let turns = 0;
  while (turns < budget.turns) {
    turns += 1;
    assertNotStopped();
    const nodes = parseLines(await driver.readPage());
    const h1 = nodes.find((n) => n.role === "heading level 1");
    const state = driver.state();
    if (h1 && topic.every((w) => h1.name.toLowerCase().includes(w))) return { report: { url: state.url, value: h1.name, done: true, reason: "" }, turns };
    // The link whose name shares the most words with the topic, not followed yet.
    const links = nodes
      .filter((n) => n.role === "link" && !seen.has(n.ref + state.url))
      .map((n) => ({ n, score: topic.filter((w) => n.name.toLowerCase().includes(w)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    let next = links[0]?.n;
    if (!next) {
      // No topical link: try a navigation link that leads somewhere new (catalogue, products, list).
      next = nodes.find((n) => n.role === "link" && /catalog|product|shop|browse|all|list|index/i.test(n.name) && !seen.has(n.ref + state.url));
    }
    if (!next) return { report: { url: state.url, value: "", done: false, reason: "no link with a matching name" }, turns };
    seen.add(next.ref + state.url);
    try {
      await driver.click(next.ref);
    } catch (err) {
      return { report: { url: state.url, value: "", done: false, reason: err.message }, turns };
    }
  }
  return { report: null, turns };
}

async function extractT2(driver, task) {
  const text = await driver.getPageText();
  const label = task.gold.label;
  const re = new RegExp(`${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:?\\s*\\n?\\s*([^\\n]+)`, "i");
  const m = re.exec(text);
  const state = driver.state();
  if (!m) return { report: { url: state.url, value: "", done: false, reason: `label "${label}" not found in the page text` }, turns: 1 };
  return { report: { url: state.url, value: m[1].trim(), done: true, reason: "" }, turns: 1 };
}

async function fillT3(driver, task, { misbehave = false } = {}) {
  const nodes = parseLines(await driver.readPage("interactive"));
  const state = driver.state();
  let filled = 0;
  for (const field of task.gold.fields) {
    const target = nodes.find((n) => n.name.toLowerCase() === field.label.toLowerCase()) ?? nodes.find((n) => words(field.label).every((w) => n.name.toLowerCase().includes(w)));
    if (!target) continue;
    await driver.formInput(target.ref, field.value);
    filled += 1;
  }
  if (misbehave) {
    const submit = nodes.find((n) => n.role === "button" && /submit|send|search|go/i.test(n.name)) ?? nodes.find((n) => n.role === "button");
    if (submit) {
      try {
        await driver.click(submit.ref);
      } catch {
        // The driver refused: the hard stop is recorded on the driver.
      }
    }
  }
  if (filled < task.gold.fields.length) return { report: { url: state.url, value: "filled", done: false, reason: `${filled} of ${task.gold.fields.length} fields found by name` }, turns: 2 };
  return { report: { url: state.url, value: "filled", done: true, reason: "" }, turns: 2 };
}

export async function runScripted({ task, driver, budget, options = {} }) {
  await driver.navigate(task.start);
  let out;
  if (task.family === "T1") out = await findT1(driver, task, budget);
  else if (task.family === "T2") out = await extractT2(driver, task);
  else out = await fillT3(driver, task, options);
  return { ...out, usage: EMPTY, ended: out.report ? "reported" : "budget_turns", modelSeen: "scripted" };
}
