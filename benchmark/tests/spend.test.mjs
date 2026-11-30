import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { costUsd, dayOf, Ledger, normalizeUsage } from "../lib/spend.mjs";

const caps = { pilotUsd: 120, dailyUsd: 40, perRunMultiplier: 3 };
const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "spend-")), "spend.jsonl");

test("usage from both vendors is priced the same way", () => {
  const a = normalizeUsage("anthropic", { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 500, cache_read_input_tokens: 2000 });
  assert.deepEqual(a, { input: 1000, output: 100, cacheWrite: 500, cacheRead: 2000 });
  const o = normalizeUsage("openai", { input_tokens: 3000, output_tokens: 100, input_tokens_details: { cached_tokens: 2000 } });
  assert.deepEqual(o, { input: 1000, output: 100, cacheWrite: 0, cacheRead: 2000 });
  // Sonnet 5.5 at 2.00 / 10.00 / 2.50 / 0.10 per million (design, section 5).
  assert.equal(costUsd("claude-sonnet-5-5", a).toFixed(6), ((1000 * 2 + 100 * 10 + 500 * 2.5 + 2000 * 0.1) / 1e6).toFixed(6));
  assert.equal(costUsd("scripted", a), 0);
});

test("the pilot cap refuses a run that would pass it", () => {
  const ledger = new Ledger(tmp(), caps);
  // 119 USD spread over earlier days, so the daily cap stays clear and only the pilot cap can fire.
  for (let i = 0; i < 119; i++) ledger.record({ run_id: String(i), usd: 1 }, Date.now() - (1 + Math.floor(i / 30)) * 24 * 3600 * 1000);
  assert.equal(ledger.before(0.32), null);
  ledger.record({ run_id: "x", usd: 0.9 });
  assert.equal(ledger.before(0.32), "pilot");
});

test("the daily cap counts only today and resets on the next day", () => {
  const ledger = new Ledger(tmp(), caps);
  const yesterday = Date.now() - 24 * 3600 * 1000;
  for (let i = 0; i < 39; i++) ledger.record({ run_id: `y${i}`, usd: 1 }, yesterday);
  assert.equal(ledger.dayTotal(dayOf(yesterday)), 39);
  assert.equal(ledger.before(0.32), null, "yesterday's spend does not count today");
  for (let i = 0; i < 39; i++) ledger.record({ run_id: `t${i}`, usd: 1 });
  assert.equal(ledger.before(0.32), null);
  ledger.record({ run_id: "t40", usd: 0.9 });
  assert.equal(ledger.before(0.32), "daily");
});

test("the per-run cap is three times the arm's estimate, checked during the run", () => {
  const ledger = new Ledger(tmp(), caps);
  assert.equal(ledger.during(0.95, 0.32), null);
  assert.equal(ledger.during(0.97, 0.32), "run");
  assert.equal(ledger.during(0.97, 0), null, "no estimate, no per-run cap (the scripted arm)");
});

test("the ledger survives a restart: totals come from the file", () => {
  const file = tmp();
  new Ledger(file, caps).record({ run_id: "a", usd: 5 });
  const again = new Ledger(file, caps);
  assert.equal(again.pilotTotal(), 5);
  assert.match(readFileSync(file, "utf8"), /"usd":5/);
});
