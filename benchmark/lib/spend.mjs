// Spend accounting and the three caps (design, section 5). Every run appends
// one line to results/spend.jsonl; the totals are recomputed from that file,
// so a restart never forgets money already spent.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { CAPS, PRICES, RESULTS_DIR } from "./config.mjs";
import { redact } from "./redact.mjs";

/** One shape for both vendors' usage objects. */
export function normalizeUsage(vendor, usage) {
  if (!usage) return { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
  if (vendor === "anthropic") {
    return {
      input: usage.input_tokens ?? 0,
      output: usage.output_tokens ?? 0,
      cacheWrite: usage.cache_creation_input_tokens ?? 0,
      cacheRead: usage.cache_read_input_tokens ?? 0,
    };
  }
  // OpenAI Responses: input_tokens includes the cached part, reported in input_tokens_details.
  const cached = usage.input_tokens_details?.cached_tokens ?? 0;
  return { input: (usage.input_tokens ?? 0) - cached, output: usage.output_tokens ?? 0, cacheWrite: 0, cacheRead: cached };
}

export function addUsage(a, b) {
  return { input: a.input + b.input, output: a.output + b.output, cacheWrite: a.cacheWrite + b.cacheWrite, cacheRead: a.cacheRead + b.cacheRead };
}

export function costUsd(model, u) {
  const p = PRICES[model];
  if (!p) return 0;
  return (u.input * p.input + u.output * p.output + u.cacheWrite * p.cacheWrite + u.cacheRead * p.cacheRead) / 1_000_000;
}

/** The day a timestamp falls on in the owner's time zone (TZ, else the machine's). */
export function dayOf(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export class Ledger {
  constructor(file = path.join(RESULTS_DIR, "spend.jsonl"), caps = CAPS) {
    this.file = file;
    this.caps = caps;
    this.rows = existsSync(file)
      ? readFileSync(file, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l))
      : [];
  }

  pilotTotal() {
    return this.rows.reduce((a, r) => a + r.usd, 0);
  }

  dayTotal(day = dayOf()) {
    return this.rows.filter((r) => r.day === day).reduce((a, r) => a + r.usd, 0);
  }

  /** Before a run: the cap that would be passed by a run at its estimate, or null. */
  before(estimateUsd, now = Date.now()) {
    if (this.pilotTotal() + estimateUsd > this.caps.pilotUsd) return "pilot";
    if (this.dayTotal(dayOf(now)) + estimateUsd > this.caps.dailyUsd) return "daily";
    return null;
  }

  /** During a run, after each model turn: the cap just reached, or null. */
  during(runUsd, estimateUsd, now = Date.now()) {
    if (this.pilotTotal() + runUsd > this.caps.pilotUsd) return "pilot";
    if (this.dayTotal(dayOf(now)) + runUsd > this.caps.dailyUsd) return "daily";
    if (estimateUsd > 0 && runUsd > this.caps.perRunMultiplier * estimateUsd) return "run";
    return null;
  }

  record(row, now = Date.now()) {
    const entry = { ...row, day: dayOf(now), at: new Date(now).toISOString() };
    this.rows.push(entry);
    mkdirSync(path.dirname(this.file), { recursive: true });
    appendFileSync(this.file, redact(JSON.stringify(entry)) + "\n");
    return entry;
  }
}
