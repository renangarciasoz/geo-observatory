// Runs the site's own checker on every indexable page of a deployed copy and
// prints the score, the blockers and the failing checks per page, plus the
// site score the way /site computes it (content pages only). The checker
// refuses private addresses, so point it at a public deployment:
//   npm run self-check -- https://geo-observatory.com
// Exit code 1 when any content page has a blocker or scores under the target
// (SELF_CHECK_MIN, default 100).
import { readdirSync, readFileSync } from "node:fs";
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
// Same rule as lib/pageKinds.ts: index, about, glossary and benchmark pages are checked for blockers but not scored.
// Explainer posts (frontmatter kind: explainer) are not held to the length band either (docs/seo-geo.md).
const UTILITY = new Set(["/posts", "/site", "/about", "/glossary", "/benchmark"]);
for (const f of readdirSync(path.join(root, "content", "posts")).filter((x) => x.endsWith(".mdx")).sort()) {
  const route = `/posts/${f.replace(/\.mdx$/, "")}`;
  routes.push(route);
  if (/^kind:\s*explainer/m.test(readFileSync(path.join(root, "content", "posts", f), "utf8"))) UTILITY.add(route);
}
const rows = [];
for (const route of routes) {
  const target = `${base}${route}`;
  const res = await fetch(`${base}/api/check?url=${encodeURIComponent(target)}&site=1`, { headers: { "user-agent": "geo-observatory-self-check" } });
  const body = await res.json();
  if (!body.ok) {
    rows.push({ route, score: 0, words: 0, blockers: [body.error.code], failing: [], utility: UTILITY.has(route) });
    continue;
  }
  rows.push({
    route,
    score: body.score.value,
    words: body.features.word_count,
    headings: body.derived.headings_per_1k,
    blockers: body.issues.filter((i) => i.found).map((i) => `${i.id}${i.severity === "warning" ? " (warning)" : ""}: ${i.evidence}`),
    failing: body.checklist.checks.items.filter((c) => c.status === "fail").map((c) => `${c.id}: ${c.note}`),
    utility: UTILITY.has(route),
  });
}

let bad = 0;
for (const r of rows) {
  const flag = r.utility ? "utility" : r.score >= min && !r.blockers.some((b) => !b.includes("warning")) ? "ok" : "FAIL";
  if (flag === "FAIL") bad += 1;
  console.log(`${flag.padEnd(8)} ${String(r.score).padStart(3)}  ${r.route.padEnd(44)} ${String(r.words).padStart(5)} words  h/1k ${r.headings == null ? "  –" : r.headings.toFixed(1).padStart(4)}  ${[...r.blockers, ...r.failing].join(" · ")}`);
}
const content = rows.filter((r) => !r.utility);
const siteScore = Math.round(content.reduce((a, r) => a + r.score, 0) / content.length);
console.log(`\nsite score ${siteScore} over ${content.length} content pages (${rows.length - content.length} utility pages not counted)`);
console.log(bad ? `${bad} content page(s) under ${min} or blocked` : `every content page scores ${min} with no blockers`);
process.exit(bad ? 1 : 0);
