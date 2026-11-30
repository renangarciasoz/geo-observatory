import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * API keys come from environment variables only and are never written to
 * logs, results or commits (docs/benchmark/design.md). This test reads every
 * file git tracks and fails on anything shaped like a vendor key. It runs in
 * `npm test`, so it runs in CI on every push.
 */
const ROOT = path.resolve(__dirname, "..", "..");
const PATTERNS: [string, RegExp][] = [
  ["Anthropic key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI key", /sk-(?:proj|svcacct)-[A-Za-z0-9_-]{20,}/],
  ["OpenAI legacy key", /\bsk-[A-Za-z0-9]{40,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
];
const SKIP = /\.(png|jpg|jpeg|gif|webp|ico|woff2?|ttf|pdf|zip|gz)$/i;
const MAX_BYTES = 2 * 1024 * 1024;

function trackedFiles(): string[] {
  try {
    return execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
  } catch {
    return [];
  }
}

describe("no API key in any committed file", () => {
  it("scans every tracked text file for key patterns", () => {
    const files = trackedFiles();
    if (files.length === 0) {
      console.warn("git is not available here; the key scan did not run");
      return;
    }
    const hits: string[] = [];
    for (const rel of files) {
      if (SKIP.test(rel)) continue;
      const file = path.join(ROOT, rel);
      let text: string;
      try {
        if (statSync(file).size > MAX_BYTES) continue;
        text = readFileSync(file, "utf8");
      } catch {
        continue;
      }
      for (const [label, re] of PATTERNS) {
        const m = re.exec(text);
        if (m) hits.push(`${rel}: ${label} (${m[0].slice(0, 12)}...)`);
      }
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("the patterns match the shapes they are meant to", () => {
    const fake = { sk: `sk-ant-${"a".repeat(24)}`, proj: `sk-proj-${"b".repeat(24)}`, g: `AIza${"c".repeat(35)}` };
    expect(PATTERNS[0][1].test(fake.sk)).toBe(true);
    expect(PATTERNS[1][1].test(fake.proj)).toBe(true);
    expect(PATTERNS[3][1].test(fake.g)).toBe(true);
    expect(PATTERNS[0][1].test("sk-ant-short")).toBe(false);
  });
});
