/**
 * The "Key numbers" for each finding, read from public/data at build time.
 * No number here is typed by hand: every value is computed from a JSON, so
 * the posts cannot drift from the data.
 */
import type { StatCardProps } from "@/components/cards/StatCard";
import { drCorrelation, formatEffects, lengthCurve, pageTypes, platformSummary } from "./benchmarks";
import { PLATFORMS, type Finding } from "./findings";

const fmt1 = (v: number) => v.toFixed(1);
const fmt2 = (v: number) => v.toFixed(2);
const int = (v: number) => Math.round(v).toLocaleString("en-US");
const signed = (v: number, d = 1) => `${v > 0 ? "+" : ""}${v.toFixed(d)}`;

function platform(key: "chatgpt" | "google" | "perplexity") {
  return platformSummary.find((p) => p.platform === key)!;
}

function bandMean(band: string): { points: number; pages: number } {
  const rows = lengthCurve.filter((r) => r.length_band === band);
  return { points: (rows.reduce((a, r) => a + r.median_pct, 0) / rows.length) * 100, pages: rows.reduce((a, r) => a + r.pages, 0) };
}

export function keyNumbers(slug: Finding["slug"]): StatCardProps[] {
  switch (slug) {
    case "platforms": {
      const c = platform("chatgpt");
      const p = platform("perplexity");
      const g = platform("google");
      return [
        { label: "Sources per answer, ChatGPT", value: fmt1(c.sources_per_answer), n: `${int(c.answers)} answers`, color: PLATFORMS.chatgpt.color, source: "platform_summary.json" },
        { label: "Sources per answer, Perplexity", value: fmt1(p.sources_per_answer), n: `${int(p.answers)} answers`, color: PLATFORMS.perplexity.color, source: "platform_summary.json" },
        {
          label: "Median influence score, ChatGPT vs Google",
          value: `${fmt2(c.median_influence)} vs ${fmt2(g.median_influence)}`,
          n: `${int(c.citations + g.citations)} citations`,
          source: "platform_summary.json",
        },
      ];
    }
    case "seo":
      return drCorrelation.map((d) => ({
        label: `Correlation DR vs influence, ${PLATFORMS[d.platform].label}`,
        value: fmt2(d.cor_dr_influence),
        unit: "within platform",
        color: PLATFORMS[d.platform].color,
        source: "dr_correlation.json",
      }));
    case "length": {
      const short = bandMean("<100");
      const mid = bandMean("1k-2k");
      const long = bandMean("5k+");
      return [
        { label: "Median influence percentile, under 100 words", value: int(short.points), unit: "th", n: `${int(short.pages)} pages`, source: "length_curve.json" },
        { label: "Median influence percentile, 1k to 2k words", value: int(mid.points), unit: "th", n: `${int(mid.pages)} pages`, source: "length_curve.json" },
        { label: "Median influence percentile, 5k+ words", value: int(long.points), unit: "th", n: `${int(long.pages)} pages`, delta: `${signed(long.points - mid.points)} vs 1k to 2k`, source: "length_curve.json" },
      ];
    }
    case "formats": {
      const e = (term: string) => formatEffects.find((f) => f.term === term)!;
      const d = e("definition");
      const c = e("comparison");
      const q = e("qa format");
      return [
        { label: "Definition, effect at fixed length", value: signed(d.estimate), unit: "points", n: `95% CI ${signed(d["conf.low"])} to ${signed(d["conf.high"])}`, source: "format_effects.json" },
        { label: "Comparison, effect at fixed length", value: signed(c.estimate), unit: "points", n: `95% CI ${signed(c["conf.low"])} to ${signed(c["conf.high"])}`, source: "format_effects.json" },
        { label: "Q&A format, effect at fixed length", value: signed(q.estimate), unit: `points, p = ${q["p.value"].toFixed(2)}`, n: "not significant", source: "format_effects.json" },
      ];
    }
    case "page-types":
      return [...pageTypes]
        .sort((a, b) => b.influence - a.influence)
        .map((p) => ({
          label: `${p.cluster}, average influence percentile`,
          value: int(p.influence * 100),
          unit: "th",
          n: `~${int(p.words)} words, DR ${int(p.dr)}`,
          source: "page_types.json",
        }));
    default:
      return [];
  }
}

/** Reading time at 200 words per minute, from the finding's own text. */
export function readingTime(finding: Finding): string {
  const words = [finding.title, finding.subtitle, ...finding.body, finding.caveat].join(" ").split(/\s+/).length;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}
