/**
 * Builds the research aggregates in data/public from data/processed/geo_features.csv.
 *
 *   cd site && npm run build:research        (Node 22.18 or newer, no dependencies)
 *
 * Reads the CSV once (read-only), runs every aggregate in ./aggregates.ts and
 * writes one JSON per aggregate plus a shared `meta` block: source, n, seed,
 * bootstrap reps, minimum group size and the date. Then copies them into
 * site/public/data like the prebuild step does.
 *
 * Nothing row-level leaves this script: outputs are counts, medians, rates,
 * differences, correlations and model coefficients, each with its n.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { domainTypes, industries, modelSummary, overview, questionTypes, structure, topVsRest, unreadable } from "./aggregates.ts";
import { parseCsv } from "./csv.ts";
import { BOOT, MIN_GROUP, SEED } from "./stats.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..", "..");
const INPUT = path.join(root, "data", "processed", "geo_features.csv");
const OUT = path.join(root, "data", "public");
const SITE_OUT = path.join(root, "site", "public", "data");

const rows = parseCsv(readFileSync(INPUT, "utf8"));
console.log(`rows: ${rows.length}`);

const meta = {
  source: "GEO Citation Lab (CC BY 4.0), data/processed/geo_features.csv after cleaning (analysis/class_project.R)",
  rows: rows.length,
  seed: SEED,
  bootstrap_reps: BOOT,
  ci: "percentile bootstrap, 95%",
  min_group_size: MIN_GROUP,
  generated_at: new Date().toISOString().slice(0, 10),
  script: "site/scripts/research/build.ts",
};

const outputs: Record<string, () => unknown> = {
  question_types: () => questionTypes(rows),
  domain_types: () => domainTypes(rows),
  industries: () => industries(rows),
  structure: () => structure(rows),
  unreadable: () => unreadable(rows),
  top_vs_rest: () => topVsRest(rows),
  model_summary: () => modelSummary(rows),
  dataset_overview: () => overview(rows),
};

mkdirSync(SITE_OUT, { recursive: true });
for (const [name, build] of Object.entries(outputs)) {
  const started = Date.now();
  const data = build();
  const file = path.join(OUT, `${name}.json`);
  writeFileSync(file, JSON.stringify({ meta, ...(data as object) }, null, 2) + "\n");
  copyFileSync(file, path.join(SITE_OUT, `${name}.json`));
  console.log(`${name}.json  ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
