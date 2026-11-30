// Checks that every indexable page is served as HTML with its content, no
// JavaScript needed (docs/seo-geo.md). Fetches the raw HTML the way a plain
// crawler does and looks for the expected text, a single h1, the canonical
// link, JSON-LD, and for posts a real table. Needs a running site:
//   npm run build && npm start   (another terminal)
//   npm run check:nojs           [BASE_URL=http://localhost:3000]
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const routes = [
  { path: "/", expect: "Will AI answers lean on your page?" },
  { path: "/posts", expect: "Posts" },
  { path: "/methodology", expect: "How influence is measured" },
  { path: "/about", expect: "Renan Garcia" },
  { path: "/glossary", expect: "Influence percentile" },
  { path: "/benchmark", expect: "It never submits a form" },
  { path: "/site", expect: "Check a whole site" },
];
for (const f of readdirSync(path.join(root, "content", "posts")).filter((x) => x.endsWith(".mdx"))) {
  routes.push({ path: `/posts/${f.replace(/\.mdx$/, "")}`, expect: "Sources", post: true });
}

let failures = 0;
let routeFailures = 0;
const fail = (route, msg) => {
  failures += 1;
  routeFailures += 1;
  console.log(`FAIL ${route}: ${msg}`);
};

for (const r of routes) {
  routeFailures = 0;
  let html = "";
  let status = 0;
  try {
    const res = await fetch(`${BASE}${r.path}`, { headers: { accept: "text/html", "user-agent": "geo-observatory-nojs-check" }, redirect: "manual" });
    status = res.status;
    html = await res.text();
  } catch (e) {
    fail(r.path, `fetch error ${e.message}`);
    continue;
  }
  if (status !== 200) fail(r.path, `status ${status}`);
  if (!html.includes(r.expect)) fail(r.path, `missing text "${r.expect}"`);
  const h1s = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1s !== 1) fail(r.path, `${h1s} h1 elements, expected 1`);
  if (!/<link[^>]+rel="canonical"/.test(html)) fail(r.path, "no canonical link");
  if (!/<html[^>]+lang="en"/.test(html)) fail(r.path, 'no lang="en"');
  if (!/application\/ld\+json/.test(html)) fail(r.path, "no JSON-LD");
  // Explainers carry no chart (docs/seo-geo.md); findings must ship every chart's numbers as a table.
  const explainer = /data-kind="explainer"/.test(html);
  if (r.post && !explainer && !/<table/.test(html)) fail(r.path, "no table in the HTML (charts must ship their numbers)");
  if (r.post && !/<time[^>]+datetime=/i.test(html)) fail(r.path, "no <time datetime>");
  console.log(`${routeFailures ? "     " : "ok   "}${r.path}`.padEnd(40), `${status} ${(html.length / 1024).toFixed(0)} KB`);
}

for (const [p, needle] of [
  ["/sitemap.xml", "<urlset"],
  ["/robots.txt", "Sitemap:"],
  ["/this-page-does-not-exist", null],
]) {
  const res = await fetch(`${BASE}${p}`, { redirect: "manual" });
  const text = await res.text();
  if (needle === null) {
    if (res.status !== 404) fail(p, `expected 404, got ${res.status}`);
  } else if (res.status !== 200 || !text.includes(needle)) fail(p, `status ${res.status}, missing "${needle}"`);
}
for (const old of ["/length", "/seo"]) {
  const res = await fetch(`${BASE}${old}`, { redirect: "manual" });
  if (![301, 308].includes(res.status)) fail(old, `expected a permanent redirect, got ${res.status}`);
}

console.log(failures ? `${failures} failure(s)` : "all routes render without JavaScript");
process.exit(failures ? 1 : 0);
