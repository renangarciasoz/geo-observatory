/**
 * Builds data/public/benchmarks.json from data/processed/geo_features.csv.
 *
 * Output: per length band x industry, medians and quartiles of the metrics the
 * checker can measure, and the share of pages with each content format, for
 * top sources (is_top_source, the #1 source of an answer) vs the rest.
 * Aggregates only. Industry groups with fewer than MIN_GROUP top sources or
 * fewer than MIN_GROUP other pages are not written; the checker falls back to
 * the "all industries" row of the same band, and the fallback is recorded.
 *
 * No dependencies. Run from the repo root with Node 22.18 or newer:
 *   node scripts/build_benchmarks.ts
 * or from site/:  npm run build:benchmarks
 *
 * This script only reads the CSV. It never writes anything under data/processed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const INPUT = path.join(root, "data", "processed", "geo_features.csv");
const OUTPUT = path.join(root, "data", "public", "benchmarks.json");
const MIN_GROUP = 30;

const LENGTH_BANDS = ["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"];
const INDUSTRIES = ["commerce", "finance", "healthcare", "local", "news", "technology"];

// Checker metric -> CSV column. headings_per_1k is NA under 100 words, like the analysis.
const METRICS: Record<string, string> = {
  word_count: "cit_word_count",
  headings_per_1k: "headings_per_1k",
  paragraph_count: "cit_paragraph_count",
  avg_para_words: "cit_avg_para_words",
  list_count: "cit_list_count",
  list_item_count: "cit_list_item_count",
  table_count: "cit_table_count",
  image_count: "cit_image_count",
  link_count: "cit_link_count",
  title_question_match: "title_question_match",
  n_formats: "n_formats",
};

const FORMATS: Record<string, string> = {
  numbers: "cit_has_numbers",
  definition: "cit_has_definition",
  howto: "cit_has_howto",
  comparison: "cit_has_comparison",
  qa_format: "cit_has_qa_format",
};

const REQUIRED = ["has_content", "length_band", "category", "is_top_source", "log_words", ...Object.values(METRICS), ...Object.values(FORMATS)];

type Row = Record<string, string>;

interface Quartiles {
  p25: number;
  p50: number;
  p75: number;
}

interface Profile {
  n: number;
  metrics: Record<string, Quartiles | null>;
  formats: Record<string, number>;
}

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF or LF. Good enough for readr output. */
function parseCsv(text: string): Row[] {
  const rows: string[][] = [];
  let field = "";
  let record: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      rows.push(record);
      field = "";
      record = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    rows.push(record);
  }
  // readr writes a UTF-8 byte order mark (U+FEFF) in front of the first column name.
  const header = rows[0].map((h) => (h.charCodeAt(0) === 0xfeff ? h.slice(1) : h));
  return rows.slice(1).filter((r) => r.length > 1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** R's default quantile (type 7). */
function quantile(sorted: number[], p: number): number {
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function numeric(value: string | undefined): number | null {
  if (value === undefined || value === "" || value === "NA") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function profile(rows: Row[]): Profile {
  const metrics: Record<string, Quartiles | null> = {};
  for (const [key, column] of Object.entries(METRICS)) {
    const values = rows
      .map((r) => numeric(r[column]))
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    metrics[key] =
      values.length >= MIN_GROUP
        ? {
            p25: round(quantile(values, 0.25), 2),
            p50: round(quantile(values, 0.5), 2),
            p75: round(quantile(values, 0.75), 2),
          }
        : null;
  }
  const formats: Record<string, number> = {};
  for (const [key, column] of Object.entries(FORMATS)) {
    const known = rows.filter((r) => r[column] === "TRUE" || r[column] === "FALSE");
    formats[key] = known.length ? round(known.filter((r) => r[column] === "TRUE").length / known.length, 3) : 0;
  }
  return { n: rows.length, metrics, formats };
}

function meanSd(values: number[]): { mean: number; sd: number } {
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  const v = values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1);
  return { mean: round(m, 4), sd: round(Math.sqrt(v), 4) };
}

function main(): void {
  const all = parseCsv(readFileSync(INPUT, "utf8"));
  const missing = REQUIRED.filter((c) => !(c in all[0]));
  if (missing.length) {
    throw new Error(`geo_features.csv is missing columns: ${missing.join(", ")}`);
  }
  const withContent = all.filter((r) => r.has_content === "TRUE");
  console.log(`rows: ${all.length}, with content: ${withContent.length}`);

  const groups: Record<string, unknown>[] = [];
  const fallbacks: Record<string, unknown>[] = [];

  for (const band of LENGTH_BANDS) {
    const inBand = withContent.filter((r) => r.length_band === band);
    for (const industry of ["all", ...INDUSTRIES]) {
      const rows = industry === "all" ? inBand : inBand.filter((r) => r.category === industry);
      const top = rows.filter((r) => r.is_top_source === "TRUE");
      const rest = rows.filter((r) => r.is_top_source === "FALSE");
      if (industry !== "all" && (top.length < MIN_GROUP || rest.length < MIN_GROUP)) {
        fallbacks.push({ length_band: band, industry, n_top: top.length, n_rest: rest.length, uses: "all" });
        continue;
      }
      groups.push({
        length_band: band,
        industry,
        n_top: top.length,
        n_rest: rest.length,
        top: profile(top),
        rest: profile(rest),
      });
    }
  }

  const logWords = withContent.map((r) => numeric(r.log_words)).filter((v): v is number => v !== null);
  const headings = withContent.map((r) => numeric(r.headings_per_1k)).filter((v): v is number => v !== null);

  const output = {
    generated_at: new Date().toISOString().slice(0, 10),
    source: "GEO Citation Lab (CC BY 4.0), data/processed/geo_features.csv, pages with content only",
    min_group_size: MIN_GROUP,
    rows_with_content: withContent.length,
    top_source_rate: round(withContent.filter((r) => r.is_top_source === "TRUE").length / withContent.length, 4),
    length_bands: LENGTH_BANDS,
    industries: ["all", ...INDUSTRIES],
    metrics: Object.keys(METRICS),
    formats: Object.keys(FORMATS),
    scale: {
      log_words: meanSd(logWords),
      headings_per_1k: meanSd(headings),
    },
    groups,
    fallbacks,
  };

  writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + "\n");
  console.log(`wrote ${OUTPUT}: ${groups.length} groups, ${fallbacks.length} fallbacks`);
}

main();
