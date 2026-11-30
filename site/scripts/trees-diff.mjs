// Compares two tree-preview files (content/trees.json before and after a
// regeneration) on the trees alone, ignoring dates. Exit code 1 when they
// differ, so the CI job can say the committed previews are stale.
//   node scripts/trees-diff.mjs before.json after.json
import { readFileSync } from "node:fs";

const [before, after] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, "utf8")));
const trees = (file) => JSON.stringify(file.pages.map((p) => [p.page, p.tree]));
if (trees(before) === trees(after)) {
  console.log("tree previews unchanged");
  process.exit(0);
}
for (const p of after.pages) {
  const old = before.pages.find((x) => x.page === p.page);
  if (!old || JSON.stringify(old.tree) !== JSON.stringify(p.tree)) console.log(`${p.page}: changed (${p.tree.interactiveCount} controls, ${p.tree.unnamedCount} without a name)`);
}
process.exit(1);
