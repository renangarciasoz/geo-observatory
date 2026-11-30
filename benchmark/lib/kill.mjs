// The kill switch (design, section 9): a file benchmark/STOP or the
// environment variable BENCHMARK_STOP=1, checked before every model turn and
// every navigation. `touch benchmark/STOP` stops everything within one step.
import { existsSync } from "node:fs";
import { STOP_FILE } from "./config.mjs";

export function stopRequested(file = STOP_FILE, env = process.env) {
  if (env.BENCHMARK_STOP === "1") return "env";
  if (existsSync(file)) return "file";
  return null;
}

export class StopError extends Error {
  constructor(source) {
    super(`stopped: the kill switch is set (${source})`);
    this.code = "stopped";
  }
}

export function assertNotStopped(file, env) {
  const s = stopRequested(file, env);
  if (s) throw new StopError(s);
}
