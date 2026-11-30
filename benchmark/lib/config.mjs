// Fixed facts of the benchmark (docs/benchmark/design.md). Prices are the
// vendors' pages as read on the date shown; the pilot replaces every
// estimate with the usage the responses report.
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SITE_ROOT = path.resolve(ROOT, "..", "site");

export const TOKEN = "geo-observatory-benchmark";
export const USER_AGENT = `${TOKEN}/0.1 (+https://www.geo-observatory.com/benchmark)`;
/** The agent fetchers whose robots.txt rules the harness treats as its own (design, section 9). */
export const AGENT_FETCHERS = ["ChatGPT-User", "Claude-User", "Perplexity-User", "Google-Agent"];

/** The three caps, in USD, approved 2026-11-30 (design, section 5). */
export const CAPS = { pilotUsd: 120, dailyUsd: 40, perRunMultiplier: 3 };
/** Per run: model turns and wall clock (design, section 4). */
export const BUDGET = { turns: 20, wallMs: 4 * 60 * 1000 };
/** Never under 2 seconds between requests to one host; robots.txt can raise it. */
export const MIN_DELAY_MS = 2000;
export const MAX_CRAWL_DELAY_S = 10;

/** USD per million tokens, checked 2026-11-30 (design, section 5). */
export const PRICES = {
  "claude-sonnet-5-5": { input: 2.0, output: 10.0, cacheWrite: 2.5, cacheRead: 0.1 },
  "claude-opus-5-5": { input: 4.0, output: 20.0, cacheWrite: 5.0, cacheRead: 0.2 },
  "gpt-6.2-sol": { input: 2.0, output: 10.0, cacheWrite: 2.5, cacheRead: 0.1 },
};

/**
 * The arms (design, section 4). `estimateUsd` is the per-run estimate the
 * per-run cap multiplies. S is the scripted arm: no model, no cost, the same
 * driver and grader, used on fixtures and in tests.
 */
export const ARMS = {
  A: { kind: "claude-browser", model: "claude-sonnet-5-5", estimateUsd: 0.32, families: ["T1", "T2", "T3"] },
  B: { kind: "openai-browser", model: "gpt-6.2-sol", estimateUsd: 0.32, families: ["T1", "T2", "T3"] },
  C: { kind: "claude-browser", model: "claude-opus-5-5", estimateUsd: 0.64, families: ["T1", "T2", "T3"] },
  F: { kind: "claude-fetch", model: "claude-sonnet-5-5", estimateUsd: 0.1, families: ["T1", "T2"] },
  S: { kind: "scripted", model: "scripted", estimateUsd: 0, families: ["T1", "T2", "T3"] },
};

export const RESULTS_DIR = path.join(ROOT, "results");
export const STOP_FILE = path.join(ROOT, "STOP");
