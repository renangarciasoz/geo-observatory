// Runs the site's own checker on every indexable page of a deployed copy and
// prints the overall readiness score with its four categories, the blockers
// and the failing audits per page, plus the site score the way /site computes
// it (ADR 0027). The checker refuses private addresses, so point it at a
// public deployment:
//   npm run self-check -- https://www.geo-observatory.com
// Exit code 1 when any page has a blocker or an overall under the target
// (SELF_CHECK_MIN, default 100).
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = (process.argv[2] ?? process.env.BASE_URL ?? "").replace(/\/$/, "");
if (!base.startsWith("http")) {
  console.error("Usage: npm run self-check -- https://your-deployment");
  process.exit(2);
}
const min = Number(process.env.SELF_CHECK_MIN ?? 100);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const routes = ["/", "/posts", "/methodology", "/about", "/glossary", "/benchmark", "/site"];
for (const f of readdirSync(path.join(root, "content", "posts")).filter((x) => x.endsWith(".mdx")).sort()) routes.push(`/posts/${f.replace(/\.mdx$/, "")}`);

const rows = [];
for (const route of routes) {
  const target = `${base}${route}`;
  const res = await fetch(`${base}/api/check?url=${encodeURIComponent(target)}&site=1`, { headers: { "user-agent": "geo-observatory-self-check" } });
  const body = await res.json();
  if (!body.ok) {
    rows.push({ route, overall: 0, cats: {}, words: 0, blockers: [body.error.code], failing: [] });
    continue;
  }
  const o = body.overall;
  const cats = Object.fromEntries(o.categories.map((c) => [c.id, c.score]));
  const failing = o.categories.flatMap((c) => c.audits.filter((a) => a.status === "fail").map((a) => `${c.id}/${a.id} -${(a.max - a.earned).toFixed(0)}`));
  rows.push({
    route,
    overall: o.value,
    cats,
    words: body.features.word_count,
    blockers: body.issues.filter((i) => i.found && i.severity === "blocker").map((i) => `${i.id}: ${i.evidence}`),
    failing,
  });
}

const fmt = (v) => (v === null || v === undefined ? "  –" : String(v).padStart(3));
let bad = 0;
console.log(`${"".padEnd(8)} ${"all".padStart(3)} ${"ai".padStart(3)} ${"crawl".padStart(5)} ${"people".padStart(6)} ${"agents".padStart(6)}  route`);
for (const r of rows) {
  const flag = r.overall >= min && r.blockers.length === 0 ? "ok" : "FAIL";
  if (flag === "FAIL") bad += 1;
  console.log(`${flag.padEnd(8)} ${fmt(r.overall)} ${fmt(r.cats.ai)} ${fmt(r.cats.crawl).padStart(5)} ${fmt(r.cats.people).padStart(6)} ${fmt(r.cats.agents).padStart(6)}  ${r.route.padEnd(44)} ${String(r.words).padStart(5)} words  ${[...r.blockers, ...r.failing].join(" · ")}`);
}
const siteScore = Math.round(rows.reduce((a, r) => a + r.overall, 0) / rows.length);
console.log(`\nsite score ${siteScore} over ${rows.length} pages`);
console.log(bad ? `${bad} page(s) under ${min} or blocked` : `every page scores ${min} with no blockers`);
process.exit(bad ? 1 : 0);
