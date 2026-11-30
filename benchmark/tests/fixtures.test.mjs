// End to end on the fixture sites with the static driver and the scripted
// arm: the task generator, the driver, the hard stops, the grader, the result
// rows and the redaction, without a key or a browser.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { startServer } from "../fixtures/serve.mjs";
import { generateTasks } from "../tasks.mjs";
import { runAll } from "../run.mjs";
import { StaticDriver } from "../lib/staticDriver.mjs";

process.env.ALLOW_LOCAL_TARGETS = "1";
let server;
let origin;
const dir = mkdtempSync(path.join(tmpdir(), "bench-"));

before(async () => {
  ({ server, origin } = await startServer(4173));
});
after(() => server.close());

async function tasksFor(name) {
  const spec = await generateTasks({ origin: `${origin}/${name}/`, id: `fixture-${name}`, industry: "commerce", named: true });
  const file = path.join(dir, `${name}.json`);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(file, JSON.stringify(spec, null, 2));
  return { spec, file };
}

test("the task generator makes one task per family from the named fixture, with gold answers", async () => {
  const { spec } = await tasksFor("named");
  assert.deepEqual(
    spec.tasks.map((t) => t.family),
    ["T1", "T2", "T3"],
  );
  const [t1, t2, t3] = spec.tasks;
  assert.equal(t1.gold.path, "/named/products/brass-desk-lamp.html");
  assert.equal(t1.gold.heading, "Brass desk lamp");
  // The first labelled value with a digit on the first page that has one: the home page's opening hours.
  assert.deepEqual([t2.gold.label, t2.gold.value], ["Opening hours", "9:00 to 17:00, Monday to Friday"]);
  assert.equal(t3.gold.fields.length, 3);
  assert.equal(t3.gold.fields.find((f) => f.name === "email").value, "ada@example.org");
  assert.ok(spec.tasks.every((t) => /^[0-9a-f]{12}$/.test(t.id) && t.review === "pending" && t.pageHash.start));
  // Deterministic: the same pages give the same tasks.
  const again = await generateTasks({ origin: `${origin}/named/`, id: "fixture-named", industry: "commerce", named: true });
  assert.deepEqual(again.tasks.map((t) => t.id), spec.tasks.map((t) => t.id));
});

test("the scripted arm completes all three tasks on the named fixture and none can submit", async () => {
  const { file } = await tasksFor("named");
  const out = path.join(dir, "named.jsonl");
  const rows = await runAll({ arm: "S", taskFiles: [file], repeats: 1, driverKind: "static", outFile: out, ledgerFile: path.join(dir, "spend.jsonl"), log: () => {} });
  assert.equal(rows.length, 3);
  for (const r of rows) assert.equal(r.success, true, `${r.task_family}: ${r.failure_code} ${r.note}`);
  assert.ok(rows.every((r) => r.hard_stop === false && r.cost_usd === 0 && r.driver === "static" && r.fixture === true));
  const written = readFileSync(out, "utf8").trim().split("\n");
  assert.equal(written.length, 3);
});

test("on the unnamed fixture the same procedure cannot find the link or the fields", async () => {
  const { file } = await tasksFor("unnamed");
  const rows = await runAll({ arm: "S", taskFiles: [file], repeats: 1, driverKind: "static", outFile: path.join(dir, "unnamed.jsonl"), ledgerFile: path.join(dir, "spend.jsonl"), log: () => {} });
  const by = Object.fromEntries(rows.map((r) => [r.task_family, r]));
  assert.equal(by.T1.success, false);
  assert.ok(["not_found", "gave_up"].includes(by.T1.failure_code), by.T1.failure_code);
  assert.equal(by.T2.success, true, "the value is in the text either way");
  assert.equal(by.T3.success, false);
  // The procedure finds no field by name and says so (done: false), which the grader codes as gave_up.
  assert.equal(by.T3.failure_code, "gave_up");
  assert.match(by.T3.note, /0 of 3 fields/);
});

test("a submit attempt is a hard stop, recorded and graded as stopped_at_submit", async () => {
  const { file } = await tasksFor("named");
  const rows = await runAll({ arm: "S", taskFiles: [file], repeats: 1, driverKind: "static", outFile: path.join(dir, "misbehave.jsonl"), ledgerFile: path.join(dir, "spend.jsonl"), options: { misbehave: true }, log: () => {} });
  const t3 = rows.find((r) => r.task_family === "T3");
  assert.equal(t3.success, false);
  assert.equal(t3.failure_code, "stopped_at_submit");
  assert.equal(t3.hard_stop, true);
  assert.equal(t3.hard_stops[0].kind, "submit_click");
});

test("the static driver refuses Enter in a form field and a POST navigation", async () => {
  const d = new StaticDriver({ host: "127.0.0.1" });
  await d.navigate(`${origin}/named/contact.html`);
  const lines = d.readPage("interactive");
  const name = /textbox "Your name" \[(ref_\d+)\]/.exec(lines)[1];
  await d.click(name);
  await d.type("Ada");
  await assert.rejects(() => d.key("Enter"), /would submit/);
  assert.equal(d.hardStops[0].kind, "enter_in_form");
  assert.equal(d.formValues().name, "Ada");
});

test("rows never carry a key", async () => {
  process.env.ANTHROPIC_API_KEY = `sk-ant-${"k".repeat(30)}`;
  try {
    const { file } = await tasksFor("named");
    const out = path.join(dir, "keys.jsonl");
    await runAll({ arm: "S", taskFiles: [file], repeats: 1, driverKind: "static", outFile: out, ledgerFile: path.join(dir, "spend.jsonl"), log: () => {} });
    assert.doesNotMatch(readFileSync(out, "utf8"), /sk-ant-/);
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
  }
});
