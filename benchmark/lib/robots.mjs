// robots.txt for the harness (design, section 9): the site's own parser,
// evaluated for the harness token and the four agent fetchers. A rule against
// any of them is a rule against the harness. Crawl-delay is honoured, never
// under the minimum, and a delay over the maximum excludes the site.
import { isAllowed, parseRobots } from "../../site/lib/robots.ts";
import { AGENT_FETCHERS, MAX_CRAWL_DELAY_S, MIN_DELAY_MS, TOKEN, USER_AGENT } from "./config.mjs";

const cache = new Map();

export async function fetchRobots(origin, fetchImpl = fetch) {
  const key = new URL(origin).origin;
  if (cache.has(key)) return cache.get(key);
  let text = "";
  let status = 0;
  try {
    const res = await fetchImpl(`${key}/robots.txt`, { headers: { "user-agent": USER_AGENT, accept: "text/plain" }, redirect: "follow" });
    status = res.status;
    text = res.status === 200 ? await res.text() : "";
  } catch {
    status = 0;
  }
  const file = { status, text, parsed: parseRobots(text), crawlDelayS: crawlDelay(text) };
  cache.set(key, file);
  return file;
}

export function clearRobotsCache() {
  cache.clear();
}

/** The crawl-delay that applies to the harness: its own group, else the `*` group. */
export function crawlDelay(text) {
  let current = [];
  let lastWasAgent = false;
  const delays = { own: null, star: null };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === "user-agent") {
      // Consecutive user-agent lines share a group; a user-agent after rules starts a new one.
      if (!lastWasAgent) current = [];
      current.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (field === "crawl-delay") {
      const n = Number(value);
      if (!Number.isFinite(n)) continue;
      if (current.includes(TOKEN)) delays.own = n;
      else if (current.includes("*")) delays.star = n;
    }
  }
  return delays.own ?? delays.star;
}

/**
 * Whether the harness may fetch `path` on a site. Disallowed when any of the
 * tokens is disallowed, so the strictest rule wins.
 */
export function verdict(file, pathWithQuery) {
  const agents = [TOKEN, ...AGENT_FETCHERS];
  const verdicts = agents.map((a) => isAllowed(file.parsed, a, pathWithQuery));
  const blocked = verdicts.find((v) => !v.allowed);
  const delay = file.crawlDelayS;
  if (delay !== null && delay > MAX_CRAWL_DELAY_S) return { allowed: false, reason: `crawl-delay ${delay}s is over the ${MAX_CRAWL_DELAY_S}s limit`, delayMs: delay * 1000 };
  if (blocked) return { allowed: false, reason: `${blocked.agent} is disallowed by "${blocked.rule?.raw ?? "a rule"}"`, delayMs: delayMs(delay) };
  return { allowed: true, reason: "", delayMs: delayMs(delay) };
}

export function delayMs(crawlDelayS) {
  return Math.max(MIN_DELAY_MS, (crawlDelayS ?? 0) * 1000);
}
