/**
 * Every public JSON file by name, plus a path accessor, so posts can pull a
 * number with `<Val f="model_summary" p="linear.r2" />` and never type one.
 *
 * Path syntax: dot-separated keys; `[key=value]` picks the first element of
 * an array whose `key` equals `value`; a bare number indexes an array.
 *   "groups[platform=chatgpt].sources_per_answer"
 *   "by_platform[platform=all].unreadable.value"
 */
import benchmarks from "@/public/data/benchmarks.json";
import datasetOverview from "@/public/data/dataset_overview.json";
import domainTypes from "@/public/data/domain_types.json";
import drCorrelation from "@/public/data/dr_correlation.json";
import formatEffects from "@/public/data/format_effects.json";
import industries from "@/public/data/industries.json";
import industryFormatLift from "@/public/data/industry_format_lift.json";
import lengthCurve from "@/public/data/length_curve.json";
import modelSummary from "@/public/data/model_summary.json";
import pageTypes from "@/public/data/page_types.json";
import platformSummary from "@/public/data/platform_summary.json";
import questionTypes from "@/public/data/question_types.json";
import structure from "@/public/data/structure.json";
import topVsRest from "@/public/data/top_vs_rest.json";
import unreadable from "@/public/data/unreadable.json";

export const DATA: Record<string, unknown> = {
  benchmarks,
  dataset_overview: datasetOverview,
  domain_types: domainTypes,
  dr_correlation: drCorrelation,
  format_effects: formatEffects,
  industries,
  industry_format_lift: industryFormatLift,
  length_curve: lengthCurve,
  model_summary: modelSummary,
  page_types: pageTypes,
  platform_summary: platformSummary,
  question_types: questionTypes,
  structure,
  top_vs_rest: topVsRest,
  unreadable,
};

export type DataFile = keyof typeof DATA;

// A segment is a key, an index, or a filter `[k=v]` / `[k=v&k2=v2]`.
const SEGMENT = /\[(\d+)\]|\[([^\]]+=[^\]]*)\]|([^.[\]]+)/g;

export function get(file: string, path: string): unknown {
  let node: unknown = DATA[file];
  if (node === undefined) throw new Error(`unknown data file "${file}"`);
  for (const m of path.matchAll(SEGMENT)) {
    if (m[1] !== undefined) {
      node = Array.isArray(node) ? node[Number(m[1])] : undefined;
    } else if (m[2] !== undefined) {
      if (!Array.isArray(node)) throw new Error(`"${path}": not an array before [${m[2]}] in ${file}`);
      const conditions = m[2].split("&").map((c) => c.split("=") as [string, string]);
      node = node.find((item) => conditions.every(([k, v]) => String((item as Record<string, unknown>)[k]) === v));
    } else if (m[3] !== undefined) {
      node = (node as Record<string, unknown>)?.[m[3]];
    }
    if (node === undefined) throw new Error(`"${path}" not found in ${file}`);
  }
  return node;
}

export function getNumber(file: string, path: string): number {
  const v = get(file, path);
  if (typeof v !== "number") throw new Error(`"${path}" in ${file} is not a number`);
  return v;
}

export interface Estimate {
  value: number;
  lo: number | null;
  hi: number | null;
}

/** Reads `{ value, lo, hi }` from the research files, or `{ estimate, conf.low, conf.high }` from the R export. */
export function getEstimate(file: string, path: string): Estimate {
  const v = get(file, path) as Record<string, unknown>;
  if (typeof v?.value === "number") {
    return { value: v.value, lo: typeof v.lo === "number" ? v.lo : null, hi: typeof v.hi === "number" ? v.hi : null };
  }
  if (typeof v?.estimate === "number") {
    return { value: v.estimate, lo: typeof v["conf.low"] === "number" ? (v["conf.low"] as number) : null, hi: typeof v["conf.high"] === "number" ? (v["conf.high"] as number) : null };
  }
  throw new Error(`"${path}" in ${file} is not an estimate`);
}
