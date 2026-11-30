import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRobots } from "../../site/lib/robots.ts";
import { crawlDelay, verdict } from "../lib/robots.mjs";

const file = (text) => ({ status: 200, text, parsed: parseRobots(text), crawlDelayS: crawlDelay(text) });

test("a rule against any agent fetcher is a rule against the harness", () => {
  const f = file("User-agent: *\nAllow: /\n\nUser-agent: Claude-User\nDisallow: /\n");
  const v = verdict(f, "/anything");
  assert.equal(v.allowed, false);
  assert.match(v.reason, /Claude-User/);
});

test("the harness token's own group applies, and paths are matched", () => {
  const f = file("User-agent: geo-observatory-benchmark\nDisallow: /private/\n");
  assert.equal(verdict(f, "/private/x").allowed, false);
  assert.equal(verdict(f, "/public").allowed, true);
});

test("crawl-delay is honoured, never under 2 seconds, and over 10 seconds excludes the site", () => {
  assert.equal(verdict(file("User-agent: *\nCrawl-delay: 1\n"), "/").delayMs, 2000);
  assert.equal(verdict(file("User-agent: *\nCrawl-delay: 5\n"), "/").delayMs, 5000);
  const slow = verdict(file("User-agent: *\nCrawl-delay: 30\n"), "/");
  assert.equal(slow.allowed, false);
  assert.match(slow.reason, /crawl-delay/);
  assert.equal(crawlDelay("User-agent: geo-observatory-benchmark\nCrawl-delay: 4\n\nUser-agent: *\nCrawl-delay: 9\n"), 4);
});

test("no file means allowed", () => {
  assert.equal(verdict(file(""), "/").allowed, true);
});
