import assert from "node:assert/strict";
import { test } from "node:test";
import { hasKey, redact, redactDeep } from "../lib/redact.mjs";

test("key patterns are replaced wherever they appear", () => {
  // Built from parts so no line of this file holds a key-shaped literal (the secret scan would flag it).
  const fake = (prefix, char, n) => prefix.join("") + char.repeat(n);
  const fakes = [fake(["sk-", "ant-"], "a", 30), fake(["sk-", "proj-"], "b", 30), fake(["AI", "za"], "c", 35), fake(["gh", "p_"], "d", 36), fake(["AK", "IA"], "E", 16)]; // gitleaks:allow
  for (const k of fakes) {
    assert.equal(hasKey(k), true);
    assert.equal(redact(`token ${k} end`), "token [redacted key] end");
  }
  assert.equal(redact("nothing here"), "nothing here");
});

test("the value of a key variable is replaced even if no pattern matches it", () => {
  process.env.OPENAI_API_KEY = "a-key-shape-nobody-expects-123456";
  try {
    assert.equal(redact("x a-key-shape-nobody-expects-123456 y"), "x [redacted key] y");
  } finally {
    delete process.env.OPENAI_API_KEY;
  }
});

test("nested values are redacted", () => {
  const out = redactDeep({ a: [`sk-ant-${"z".repeat(30)}`], b: { c: "fine" } });
  assert.deepEqual(out, { a: ["[redacted key]"], b: { c: "fine" } });
});
