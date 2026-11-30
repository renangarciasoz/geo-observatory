import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { assertNotStopped, stopRequested } from "../lib/kill.mjs";

test("the STOP file and BENCHMARK_STOP=1 both stop the harness", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "kill-"));
  const file = path.join(dir, "STOP");
  assert.equal(stopRequested(file, {}), null);
  assert.equal(stopRequested(file, { BENCHMARK_STOP: "1" }), "env");
  writeFileSync(file, "");
  assert.equal(stopRequested(file, {}), "file");
  assert.throws(() => assertNotStopped(file, {}), (err) => err.code === "stopped");
});
