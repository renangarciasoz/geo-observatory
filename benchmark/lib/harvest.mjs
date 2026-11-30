// Harvests a site's pages for the task generator (design, section 3): the
// sitemap when there is one, else links from the start page, breadth first;
// each page parsed once. Plain GETs with the benchmark user-agent, the delay
// per host and the robots.txt verdict; nothing is kept beyond this process
// except what the tasks file records (paths, headings, one labelled value,
// field labels, page hashes).
import { createHash } from "node:crypto";
import { parseHTML } from "linkedom";
import { USER_AGENT } from "./config.mjs";
import { requestDecision } from "./policy.mjs";
import { fetchRobots, verdict } from "./robots.mjs";

export const MAX_PAGES = 40;

export function hashHtml(html) {
  return createHash("sha256").update(html).digest("hex").slice(0, 16);
}

export function normalizePath(url) {
  const u = new URL(url);
  let p = u.pathname.replace(/\/index\.html?$/, "/").replace(/\/+$/, "") || "/";
  return p.toLowerCase();
}

async function get(url, fetchImpl, delayMs, clock) {
  const wait = clock.last + delayMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  clock.last = Date.now();
  const res = await fetchImpl(url, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml" }, redirect: "follow" });
  return { status: res.status, url: res.url || url, text: await res.text() };
}

/**
 * Returns the pages reachable from `startUrl` on its host: { url, path, status,
 * html, document, depth, hash }, the start page first, in discovery order.
 */
export async function harvest(startUrl, { fetchImpl = fetch, limit = MAX_PAGES, delayMs = 0, log = () => {} } = {}) {
  const start = new URL(startUrl);
  const robots = await fetchRobots(start.origin, fetchImpl);
  const allowed = (u) => {
    const d = requestDecision({ method: "GET", url: u, isNavigation: true, host: start.hostname });
    if (!d.allow) return false;
    const url = new URL(u);
    return verdict(robots, url.pathname + url.search).allowed;
  };
  if (!allowed(start.toString())) throw new Error(`robots.txt or the request policy refuses the start page ${startUrl}`);
  const clock = { last: 0 };
  const pages = [];
  const seen = new Set();
  const queue = [{ url: start.toString(), depth: 0 }];
  // Sitemap first: it lists the site's own idea of its pages.
  try {
    const sm = await get(new URL("sitemap.xml", start).toString(), fetchImpl, delayMs, clock);
    if (sm.status === 200) {
      for (const m of sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) queue.push({ url: m[1], depth: 1, fromSitemap: true });
    }
  } catch {
    // no sitemap
  }
  while (queue.length && pages.length < limit) {
    const { url, depth } = queue.shift();
    const key = normalizePath(url);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!allowed(url)) {
      log(`skipped (robots or policy): ${url}`);
      continue;
    }
    let res;
    try {
      res = await get(url, fetchImpl, delayMs, clock);
    } catch (err) {
      log(`fetch failed: ${url} ${err.message}`);
      continue;
    }
    if (res.status !== 200 || !/<html|<body|<h1/i.test(res.text)) continue;
    const { document } = parseHTML(res.text);
    pages.push({ url: res.url, path: normalizePath(res.url), status: res.status, html: res.text, document, depth, hash: hashHtml(res.text) });
    for (const a of document.querySelectorAll("a[href]")) {
      let next;
      try {
        next = new URL(a.getAttribute("href"), res.url);
      } catch {
        continue;
      }
      next.hash = "";
      if (next.hostname !== start.hostname) continue;
      if (/\.(pdf|zip|png|jpe?g|gif|svg|css|js|xml|json)$/i.test(next.pathname)) continue;
      if (!seen.has(normalizePath(next.toString()))) queue.push({ url: next.toString(), depth: depth + 1 });
    }
  }
  // Link distance from the start page, by breadth-first search over the harvested pages only.
  const byPath = new Map(pages.map((p) => [p.path, p]));
  const dist = new Map([[pages[0].path, 0]]);
  const q = [pages[0]];
  while (q.length) {
    const p = q.shift();
    for (const a of p.document.querySelectorAll("a[href]")) {
      let next;
      try {
        next = normalizePath(new URL(a.getAttribute("href"), p.url).toString());
      } catch {
        continue;
      }
      if (byPath.has(next) && !dist.has(next)) {
        dist.set(next, dist.get(p.path) + 1);
        q.push(byPath.get(next));
      }
    }
  }
  for (const p of pages) p.distance = dist.get(p.path) ?? Infinity;
  return { pages, robots };
}
