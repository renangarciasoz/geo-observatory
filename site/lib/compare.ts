/**
 * Turns a page's features into what the results page shows: a neutral
 * comparison per metric against the top sources of the same length band and
 * industry, the content formats with their measured effects, the closest
 * page type, and the data-backed action points (lib/actions.ts, ADR 0012).
 *
 * All numbers come from the aggregated JSON in public/data. Nothing about the
 * checked page leaves this request.
 */
import { buildActions, type ActionPoint, type GroupProfile } from "./actions";
import { benchmarks, pageTypes, type BenchmarkGroup, type MetricKey, type Quartiles } from "./benchmarks";
import { FORMAT_LABELS, formatEffect, type MeasuredEffect } from "./effects";
import { FORMAT_KEYS, LENGTH_BANDS, formatFlags, type DerivedFeatures, type FormatKey, type LengthBand, type PageFeatures } from "./features";

export type Where = "below" | "within" | "above";

export interface MetricComparison {
  key: MetricKey;
  label: string;
  value: number;
  /** How the value is shown. */
  format: "int" | "one" | "ratio";
  top: Quartiles;
  restMedian: number | null;
  where: Where;
  /** True when the metric has an exported effect and can become an action. */
  measured: boolean;
}

export interface FormatComparison {
  key: FormatKey;
  label: string;
  present: boolean;
  topRate: number;
  restRate: number;
  effect: MeasuredEffect;
}

export interface PageTypeMatch {
  name: string;
  description: string;
  influence: number;
  profiles: { name: string; words: number; headings: number; influence: number; distance: number }[];
}

export interface Comparison {
  lengthBand: LengthBand;
  industry: string;
  group: { length_band: LengthBand; industry: string; n_top: number; n_rest: number; fallback: boolean };
  /** What the action rules need, so the browser can re-run them on a saved snapshot. */
  profile: GroupProfile;
  metrics: MetricComparison[];
  formats: FormatComparison[];
  pageType: PageTypeMatch;
  actions: ActionPoint[];
}

const METRIC_LABELS: Record<MetricKey, { label: string; format: MetricComparison["format"] }> = {
  word_count: { label: "Words", format: "int" },
  headings_per_1k: { label: "Headings per 1,000 words", format: "one" },
  paragraph_count: { label: "Paragraphs", format: "int" },
  avg_para_words: { label: "Words per paragraph", format: "one" },
  list_count: { label: "Lists", format: "int" },
  list_item_count: { label: "List items", format: "int" },
  table_count: { label: "Tables", format: "int" },
  image_count: { label: "Images", format: "int" },
  link_count: { label: "Links", format: "int" },
  title_question_match: { label: "Title matches the question", format: "ratio" },
  n_formats: { label: "Content formats (of 5)", format: "int" },
};

const SHOWN_METRICS: MetricKey[] = [
  "word_count",
  "headings_per_1k",
  "paragraph_count",
  "avg_para_words",
  "list_count",
  "table_count",
  "image_count",
  "link_count",
  "n_formats",
  "title_question_match",
];

/** Only word count has an exported effect (length_curve.json). */
const MEASURED_METRICS = new Set<MetricKey>(["word_count"]);

export { FORMAT_LABELS };

const PAGE_TYPE_TEXT: Record<string, string> = {
  "Long reference articles":
    "About 2,800 words with most content formats. These pages were the number one source of their answer most often.",
  "Thin pages": "About 500 words, no headings, few formats. The lowest influence of the three types.",
  "Focused, smaller sites":
    "About 1,200 words, very structured, with titles that match the question. Mostly from smaller sites, and the highest average influence.",
};

export function selectGroup(band: LengthBand, industry: string): { group: BenchmarkGroup; fallback: boolean } {
  const exact = benchmarks.groups.find((g) => g.length_band === band && g.industry === industry);
  if (exact) return { group: exact, fallback: false };
  const all = benchmarks.groups.find((g) => g.length_band === band && g.industry === "all");
  if (!all) throw new Error(`no benchmark group for band ${band}`);
  return { group: all, fallback: industry !== "all" };
}

export function whereLabel(value: number, q: Quartiles): Where {
  if (value < q.p25) return "below";
  if (value > q.p75) return "above";
  return "within";
}

function metricValue(key: MetricKey, f: PageFeatures, d: DerivedFeatures): number | null {
  switch (key) {
    case "word_count":
      return f.word_count;
    case "headings_per_1k":
      return d.headings_per_1k;
    case "paragraph_count":
      return f.paragraph_count;
    case "avg_para_words":
      return f.avg_para_words;
    case "list_count":
      return f.list_count;
    case "list_item_count":
      return f.list_item_count;
    case "table_count":
      return f.table_count;
    case "image_count":
      return f.image_count;
    case "link_count":
      return f.link_count;
    case "title_question_match":
      return f.title_question_match;
    case "n_formats":
      return d.n_formats;
    default:
      return null;
  }
}

export function compareMetrics(f: PageFeatures, d: DerivedFeatures, group: BenchmarkGroup, hasQuestion: boolean): MetricComparison[] {
  const out: MetricComparison[] = [];
  for (const key of SHOWN_METRICS) {
    if (key === "title_question_match" && !hasQuestion) continue;
    const value = metricValue(key, f, d);
    const top = group.top.metrics[key];
    if (value === null || !top) continue;
    out.push({
      key,
      label: METRIC_LABELS[key].label,
      format: METRIC_LABELS[key].format,
      value,
      top,
      restMedian: group.rest.metrics[key]?.p50 ?? null,
      where: whereLabel(value, top),
      measured: MEASURED_METRICS.has(key),
    });
  }
  return out;
}

export function compareFormats(f: PageFeatures, group: BenchmarkGroup): FormatComparison[] {
  const flags = formatFlags(f);
  return FORMAT_KEYS.map((key) => ({
    key,
    label: FORMAT_LABELS[key],
    present: flags[key],
    topRate: group.top.formats[key],
    restRate: group.rest.formats[key],
    effect: formatEffect(key),
  }));
}

/**
 * Nearest page type on standardised log10(words) and headings per 1,000
 * words. Domain Rating is left out because the checker can't measure it.
 * Pages under 100 words have no headings rate, so only length is used.
 */
export function nearestPageType(wordCount: number, headingsPer1k: number | null): PageTypeMatch {
  const { log_words: lw, headings_per_1k: hp } = benchmarks.scale;
  const zWords = (Math.log10(Math.max(wordCount, 1)) - lw.mean) / lw.sd;
  const zHead = headingsPer1k === null ? null : (headingsPer1k - hp.mean) / hp.sd;
  const profiles = pageTypes
    .map((p) => {
      const dw = zWords - (Math.log10(p.words) - lw.mean) / lw.sd;
      const dh = zHead === null ? 0 : zHead - (p.headings - hp.mean) / hp.sd;
      return {
        name: p.cluster,
        words: p.words,
        headings: p.headings,
        influence: p.influence,
        distance: Math.sqrt(dw * dw + dh * dh),
      };
    })
    .sort((a, b) => a.distance - b.distance);
  const best = profiles[0];
  return { name: best.name, description: PAGE_TYPE_TEXT[best.name] ?? "", influence: best.influence, profiles };
}

export function groupProfile(group: BenchmarkGroup, industry: string): GroupProfile {
  const nextBand = LENGTH_BANDS[LENGTH_BANDS.indexOf(group.length_band) + 1];
  let next: GroupProfile["next_band"] = null;
  if (nextBand) {
    const { group: upper } = selectGroup(nextBand, industry);
    if (upper.top.metrics.word_count) {
      next = { length_band: upper.length_band, word_count: upper.top.metrics.word_count, n_top: upper.n_top };
    }
  }
  return {
    length_band: group.length_band,
    industry: group.industry,
    n_top: group.n_top,
    n_rest: group.n_rest,
    word_count: group.top.metrics.word_count,
    formats: group.top.formats,
    next_band: next,
  };
}

export function compare(f: PageFeatures, d: DerivedFeatures, industry: string, hasQuestion: boolean): Comparison {
  const { group, fallback } = selectGroup(d.length_band, industry);
  const metrics = compareMetrics(f, d, group, hasQuestion);
  const formats = compareFormats(f, group);
  const pageType = nearestPageType(f.word_count, d.headings_per_1k);
  const profile = groupProfile(group, industry);
  const actions = buildActions({ word_count: f.word_count, formats: formatFlags(f) }, profile);
  return {
    lengthBand: d.length_band,
    industry,
    group: { length_band: group.length_band, industry: group.industry, n_top: group.n_top, n_rest: group.n_rest, fallback },
    profile,
    metrics,
    formats,
    pageType,
    actions,
  };
}
