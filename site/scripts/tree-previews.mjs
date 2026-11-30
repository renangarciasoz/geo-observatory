// Generates content/trees.json: the approximate accessibility tree of the
// site's own pages, as the checker computes it, for the explainer posts.
//   npm run build && npm start          (another terminal)
//   npm run trees -- http://localhost:3000
// or against the deployed site:
//   npm run trees -- https://www.geo-observatory.com
// The checker refuses private addresses unless the server runs with
// ALLOW_LOCAL_TARGETS=1 (the CI job does; see docs/accessibility.md), so for
// a local copy start it with:  ALLOW_LOCAL_TARGETS=1 npm start
// When a page's tree differs from the committed one, the old tree is kept as
// "before", so a post can show what a fix changed. Nothing is typed by hand.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = (process.argv[2] ?? process.env.BASE_URL ?? "").replace(/\/$/, "");
if (!base.startsWith("http")) {
  console.error("Usage: npm run trees -- http://localhost:3000");
  process.exit(2);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "content", "trees.json");
// Same list as lib/trees.ts TREE_PAGES.
const PAGES = ["/", "/posts", "/posts/length", "/site", "/glossary"];

const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
const now = new Date().toISOString();
const pages = [];
for (const page of PAGES) {
  const target = `${base}${page}`;
  const res = await fetch(`${base}/api/check?url=${encodeURIComponent(target)}&site=1`, { headers: { "user-agent": "geo-observatory-tree-previews" } });
  const body = await res.json();
  if (!body.ok || !body.a11y) {
    console.error(`${page}: ${body.ok ? "no accessibility result" : `${body.error.code} ${body.error.message}`}`);
    process.exit(1);
  }
  const t = body.a11y.tree;
  const tree = { kind: t.kind, interactiveCount: t.interactiveCount, unnamedCount: t.unnamedCount, truncated: t.truncated, nodes: t.nodes.map((n) => ({ role: n.role, name: n.name, depth: n.depth, interactive: n.interactive })) };
  const old = previous?.pages?.find((p) => p.page === page);
  const changed = old && JSON.stringify(old.tree) !== JSON.stringify(tree);
  const entry = { page, source: target, generatedAt: now, tree };
  // Keep the earliest "before" so a fix stays visible across regenerations.
  if (changed) entry.before = old.before ?? { page: old.page, source: old.source, generatedAt: old.generatedAt, tree: old.tree };
  else if (old?.before) entry.before = old.before;
  pages.push(entry);
  console.log(`${page.padEnd(14)} ${tree.interactiveCount} controls, ${tree.unnamedCount} without a name${changed ? "  (changed, previous kept as before)" : ""}`);
}
writeFileSync(file, `${JSON.stringify({ version: 1, generatedAt: now, source: base, pages }, null, 2)}\n`);
console.log(`wrote ${path.relative(process.cwd(), file)}`);
