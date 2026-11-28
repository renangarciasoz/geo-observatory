// Copies the aggregated JSON files from data/public into site/public/data.
// Runs before `next dev` and `next build`. The copies are committed too, so a
// build still works when the rest of the repo is not checked out.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.resolve(here, "..", "..", "data", "public");
const target = path.resolve(here, "..", "public", "data");

if (!existsSync(source)) {
  console.log(`copy-data: ${source} not found, keeping the committed copies in public/data`);
  process.exit(0);
}

mkdirSync(target, { recursive: true });
const files = readdirSync(source).filter((f) => f.endsWith(".json"));
for (const file of files) {
  copyFileSync(path.join(source, file), path.join(target, file));
}
console.log(`copy-data: copied ${files.length} file(s) to public/data`);
