/**
 * Turns a page's features into the comparison the results page shows:
 * where each metric sits against the top sources of the same length band
 * and industry, which content formats are present, the closest page type,
 * and suggestions tied to the findings.
 *
 * All numbers come from the aggregated JSON in public/data. Nothing about the
 * checked page leaves this request.
 */
import {
  benchmarks,
  formatEffects,
  pageTypes,
  type BenchmarkGroup,
  type MetricKey,
  type Quartiles,
} from "./benchmarks";
import { FORMAT_KEYS, formatFlags, type DerivedFeatures, type FormatKey, type LengthBand, type PageFeatures } from "./features";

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
}

export interface FormatComparison {
  key: FormatKey;
  label: string;
  present: boolean;
  topRate: number;
  restRate: number;
}

export interface PageTypeMatch {
  name: string;
  description: string;
  influence: number;
  profiles: { name: string; words: number; headings: number; influence: number; distance: number }[];
}

export interface Suggestion {
  id: string;
  title: string;
  body: string;
  href: string;
  finding: string;
  /** "do" is a change worth making, "note" is context. */
  kind: "do" | "note";
}

export interface Comparison {
  lengthBand: LengthBand;
  industry: string;
  group: { length_band: LengthBand; industry: string; n_top: number; n_rest: number; fallback: boolean };
  metrics: MetricComparison[];
  formats: FormatComparison[];
  pageType: PageTypeMatch;
  suggestions: Suggestion[];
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

export const FORMAT_LABELS: Record<FormatKey, string> = {
  numbers: "Numbers",
  definition: "Definition",
  howto: "How-to steps",
  comparison: "Comparison",
  qa_format: "Q&A format",
};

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

function pct(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function points(term: string): number | null {
  const e = formatEffects.find((x) => x.term === term);
  return e ? e.estimate : null;
}

function fmtPoints(value: number | null): string {
  if (value === null) return "";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)} points`;
}

export function buildSuggestions(
  f: PageFeatures,
  d: DerivedFeatures,
  group: BenchmarkGroup,
  metrics: MetricComparison[],
  formats: FormatComparison[],
  hasQuestion: boolean,
): Suggestion[] {
  const out: Suggestion[] = [];
  const byKey = Object.fromEntries(metrics.map((m) => [m.key, m])) as Partial<Record<MetricKey, MetricComparison>>;
  const words = byKey.word_count;
  const headings = byKey.headings_per_1k;
  const flag = Object.fromEntries(formats.map((x) => [x.key, x])) as Record<FormatKey, FormatComparison>;

  if (f.word_count < 100) {
    out.push({
      id: "length-short",
      title: "Pages this short were barely used.",
      body: "Pages under 100 words sat near the bottom on every platform. Ten times more words was worth about 13 percentile points. Length is the first thing to change.",
      href: "/length",
      finding: "Length",
      kind: "do",
    });
  } else if (words && words.where === "below" && d.length_band !== "5k+") {
    out.push({
      id: "length-below",
      title: "Top sources in this band run longer.",
      body: `Your page has ${f.word_count.toLocaleString("en-US")} words. Top sources between ${group.length_band} words had ${words.top.p25.toLocaleString("en-US")} to ${words.top.p75.toLocaleString("en-US")}. Gains flatten after about 2,000 words, so this matters most on shorter pages.`,
      href: "/length",
      finding: "Length",
      kind: "do",
    });
  } else if (d.length_band === "5k+") {
    out.push({
      id: "length-long",
      title: "More words won't help much from here.",
      body: "Past 5,000 words the curve is flat, and ChatGPT's median influence dips a little. Structure and clarity are the lever now, not length.",
      href: "/length",
      finding: "Length",
      kind: "note",
    });
  }

  if (headings && headings.where === "below") {
    out.push({
      id: "structure",
      title: "Add headings.",
      body: `Your page has ${headings.value.toFixed(1)} headings per 1,000 words. Top sources in this group have ${headings.top.p25.toFixed(1)} to ${headings.top.p75.toFixed(1)}. With length held fixed, ten more headings per 1,000 words was worth about 3 percentile points.`,
      href: "/page-types",
      finding: "Page types",
      kind: "do",
    });
  }

  if (!f.has_definition) {
    out.push({
      id: "definition",
      title: "Define the main thing in one sentence.",
      body: `At the same page length, pages with a definition ("X is a ...", "X refers to ...") sat ${fmtPoints(points("definition"))} higher. ${pct(flag.definition.topRate)} of top sources in this group have one.`,
      href: "/formats",
      finding: "Formats",
      kind: "do",
    });
  }

  if (!f.has_comparison) {
    out.push({
      id: "comparison",
      title: "Add a direct comparison.",
      body: `Pages that compare options ("A vs B", "compared to", "the difference between") sat ${fmtPoints(points("comparison"))} higher at the same length. ${pct(flag.comparison.topRate)} of top sources in this group have one.`,
      href: "/formats",
      finding: "Formats",
      kind: "do",
    });
  }

  if (hasQuestion && f.title_question_match < 0.25) {
    out.push({
      id: "title",
      title: "Make the title answer the question.",
      body: `Only ${Math.round(f.title_question_match * 100)}% of the question's words appear in your title. Focused pages whose titles matched the question were the type with the highest average influence.`,
      href: "/page-types",
      finding: "Page types",
      kind: "do",
    });
  }

  if (f.has_qa_format) {
    out.push({
      id: "qa",
      title: "The Q&A format isn't doing much on its own.",
      body: "Pages in a question-and-answer format had no measurable edge once length was fixed. Keep it if it reads well, but don't count on it.",
      href: "/formats",
      finding: "Formats",
      kind: "note",
    });
  }

  if (!f.has_numbers) {
    out.push({
      id: "numbers",
      title: "Numbers help in news and finance, less elsewhere.",
      body: `${pct(flag.numbers.topRate)} of top sources in this group include figures, but at the same length the model effect is slightly negative. Add numbers when they answer the question, not to hit a quota.`,
      href: "/formats",
      finding: "Formats",
      kind: "note",
    });
  }

  out.push({
    id: "seo",
    title: "Domain authority isn't measured here, and it didn't raise influence.",
    body: "Domain Rating was slightly negatively related to influence on all three platforms. A thin page on a big domain still scored like a thin page.",
    href: "/seo",
    finding: "SEO",
    kind: "note",
  });

  return out.slice(0, 6);
}

export function compare(f: PageFeatures, d: DerivedFeatures, industry: string, hasQuestion: boolean): Comparison {
  const { group, fallback } = selectGroup(d.length_band, industry);
  const metrics = compareMetrics(f, d, group, hasQuestion);
  const formats = compareFormats(f, group);
  const pageType = nearestPageType(f.word_count, d.headings_per_1k);
  const suggestions = buildSuggestions(f, d, group, metrics, formats, hasQuestion);
  return {
    lengthBand: d.length_band,
    industry,
    group: { length_band: group.length_band, industry: group.industry, n_top: group.n_top, n_rest: group.n_rest, fallback },
    metrics,
    formats,
    pageType,
    suggestions,
  };
}
