// Post-deploy check (docs/search-console.md): fetches the home page, one post,
// the sitemap and robots.txt from a running site and fails if the canonical,
// og:url, og:image, any sitemap <loc> or the robots.txt Sitemap line names a
// host outside lib/productionHosts.json. Catches a wrong NEXT_PUBLIC_SITE_URL
// in production, which once pointed everything at a domain nobody owns.
//   BASE_URL=https://www.geo-observatory.com npm run check:origin
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOSTS = JSON.parse(readFileSync(path.join(root, "lib", "productionHosts.json"), "utf8"));

let failures = 0;
const fail = (where, msg) => {
  failures += 1;
  console.log(`FAIL ${where}: ${msg}`);
};
const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};
const check = (where, label, url) => {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) fail(where, `${label} names ${host || "no host"} (${url})`);
  else console.log(`ok   ${where.padEnd(24)} ${label.padEnd(12)} ${host}`);
};
const get = async (p) => {
  const res = await fetch(`${BASE}${p}`, { headers: { accept: "text/html,application/xml,text/plain", "user-agent": "geo-observatory-origin-check" } });
  if (res.status !== 200) fail(p, `status ${res.status}`);
  return res.text();
};

for (const p of ["/", "/posts/length"]) {
  const html = await get(p);
  const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1] ?? html.match(/<link[^>]+href="([^"]+)"[^>]+rel="canonical"/)?.[1];
  const ogUrl = html.match(/<meta[^>]+property="og:url"[^>]+content="([^"]+)"/)?.[1];
  const ogImage = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/)?.[1];
  if (!canonical) fail(p, "no canonical");
  else check(p, "canonical", canonical);
  if (!ogUrl) fail(p, "no og:url");
  else check(p, "og:url", ogUrl);
  if (!ogImage) fail(p, "no og:image");
  else check(p, "og:image", ogImage);
}

const sitemap = await get("/sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!locs.length) fail("/sitemap.xml", "no <loc> entries");
const badLocs = locs.filter((u) => !HOSTS.includes(hostOf(u)));
if (badLocs.length) fail("/sitemap.xml", `${badLocs.length} of ${locs.length} URLs name another host, e.g. ${badLocs[0]}`);
else console.log(`ok   /sitemap.xml             ${locs.length} URLs on ${HOSTS[0]}`);

const robots = await get("/robots.txt");
const sitemapLines = [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
if (!sitemapLines.length) fail("/robots.txt", "no Sitemap line");
for (const u of sitemapLines) check("/robots.txt", "Sitemap", u);

console.log(failures ? `${failures} failure(s)` : `every URL the site names is on ${HOSTS.join(", ")}`);
process.exit(failures ? 1 : 0);
