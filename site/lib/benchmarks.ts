/**
 * Types for data/public/benchmarks.json (built by scripts/build_benchmarks.ts)
 * and the other public JSON files, plus typed loaders.
 */
import benchmarksJson from "@/public/data/benchmarks.json";
import pageTypesJson from "@/public/data/page_types.json";
import formatEffectsJson from "@/public/data/format_effects.json";
import lengthCurveJson from "@/public/data/length_curve.json";
import platformSummaryJson from "@/public/data/platform_summary.json";
import drCorrelationJson from "@/public/data/dr_correlation.json";
import industryLiftJson from "@/public/data/industry_format_lift.json";
import type { FormatKey, LengthBand } from "./features";

export interface Quartiles {
  p25: number;
  p50: number;
  p75: number;
}

export type MetricKey =
  | "word_count"
  | "headings_per_1k"
  | "paragraph_count"
  | "avg_para_words"
  | "list_count"
  | "list_item_count"
  | "table_count"
  | "image_count"
  | "link_count"
  | "title_question_match"
  | "n_formats";

export interface Profile {
  n: number;
  metrics: Record<MetricKey, Quartiles | null>;
  formats: Record<FormatKey, number>;
}

export interface BenchmarkGroup {
  length_band: LengthBand;
  industry: string;
  n_top: number;
  n_rest: number;
  top: Profile;
  rest: Profile;
}

export interface Benchmarks {
  generated_at: string;
  source: string;
  min_group_size: number;
  rows_with_content: number;
  top_source_rate: number;
  length_bands: LengthBand[];
  industries: string[];
  metrics: MetricKey[];
  formats: FormatKey[];
  scale: {
    log_words: { mean: number; sd: number };
    headings_per_1k: { mean: number; sd: number };
  };
  groups: BenchmarkGroup[];
  fallbacks: Array<{ length_band: LengthBand; industry: string; n_top: number; n_rest: number; uses: string }>;
}

export interface PageType {
  cluster: string;
  influence: number;
  words: number;
  dr: number;
  headings: number;
}

export interface FormatEffect {
  term: string;
  estimate: number;
  "std.error": number;
  statistic: number;
  "p.value": number;
  "conf.low": number;
  "conf.high": number;
}

export interface LengthCurvePoint {
  platform: "chatgpt" | "google" | "perplexity";
  length_band: LengthBand;
  median_pct: number;
  pages: number;
}

export interface PlatformSummary {
  platform: "chatgpt" | "google" | "perplexity";
  answers: number;
  citations: number;
  sources_per_answer: number;
  median_influence: number;
}

export interface DrCorrelation {
  platform: "chatgpt" | "google" | "perplexity";
  cor_dr_influence: number;
}

export interface IndustryLift {
  category: string;
  format: string;
  FALSE: number;
  TRUE: number;
  lift: number;
}

export const benchmarks = benchmarksJson as unknown as Benchmarks;
export const pageTypes = pageTypesJson as PageType[];
export const formatEffects = formatEffectsJson as FormatEffect[];
export const lengthCurve = lengthCurveJson as LengthCurvePoint[];
export const platformSummary = platformSummaryJson as PlatformSummary[];
export const drCorrelation = drCorrelationJson as DrCorrelation[];
export const industryLift = industryLiftJson as IndustryLift[];

export { INDUSTRIES, isIndustry, type Industry } from "./industries";
