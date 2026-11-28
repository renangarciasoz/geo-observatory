/**
 * The "Key numbers" for each post, read from public/data at build time.
 * No number here is typed by hand: every value is computed from a JSON, so
 * the posts cannot drift from the data.
 */
import type { StatCardProps } from "@/components/cards/StatCard";
import { drCorrelation, formatEffects, lengthCurve, pageTypes, platformSummary } from "./benchmarks";
import { get, getEstimate, getNumber } from "./data";
import { PLATFORMS } from "./findings";

const fmt1 = (v: number) => v.toFixed(1);
const fmt2 = (v: number) => v.toFixed(2);
const int = (v: number) => Math.round(v).toLocaleString("en-US");
const signed = (v: number, d = 1) => `${v > 0 ? "+" : ""}${v.toFixed(d)}`;
const ci = (file: string, path: string, d = 1) => {
  const e = getEstimate(file, path);
  return e.lo === null || e.hi === null ? undefined : `95% CI ${e.lo.toFixed(d)} to ${e.hi.toFixed(d)}`;
};

function platform(key: "chatgpt" | "google" | "perplexity") {
  return platformSummary.find((p) => p.platform === key)!;
}

function bandMean(band: string): { points: number; pages: number } {
  const rows = lengthCurve.filter((r) => r.length_band === band);
  return { points: (rows.reduce((a, r) => a + r.median_pct, 0) / rows.length) * 100, pages: rows.reduce((a, r) => a + r.pages, 0) };
}

export function keyNumbers(slug: string): StatCardProps[] {
  switch (slug) {
    case "platforms": {
      const c = platform("chatgpt");
      const p = platform("perplexity");
      const g = platform("google");
      return [
        { label: "Sources per answer, ChatGPT", value: fmt1(c.sources_per_answer), n: `${int(c.answers)} answers`, color: PLATFORMS.chatgpt.color, source: "platform_summary.json" },
        { label: "Sources per answer, Perplexity", value: fmt1(p.sources_per_answer), n: `${int(p.answers)} answers`, color: PLATFORMS.perplexity.color, source: "platform_summary.json" },
        { label: "Median influence score, ChatGPT vs Google", value: `${fmt2(c.median_influence)} vs ${fmt2(g.median_influence)}`, n: `${int(c.citations + g.citations)} citations`, source: "platform_summary.json" },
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
        .map((p) => ({ label: `${p.cluster}, average influence percentile`, value: int(p.influence * 100), unit: "th", n: `~${int(p.words)} words, DR ${int(p.dr)}`, source: "page_types.json" }));
    case "question-types": {
      const why = getEstimate("question_types", "groups[question_type=why&platform=all].median_influence_pct");
      const what = getEstimate("question_types", "groups[question_type=what_is&platform=all].median_influence_pct");
      return [
        { label: "Median influence percentile, 'why' questions", value: fmt1(why.value), n: ci("question_types", "groups[question_type=why&platform=all].median_influence_pct"), source: "question_types.json" },
        { label: "Median influence percentile, 'what is' questions", value: fmt1(what.value), n: ci("question_types", "groups[question_type=what_is&platform=all].median_influence_pct"), source: "question_types.json" },
        { label: "Sources per answer, 'how to' on Perplexity", value: fmt1(getNumber("question_types", "groups[question_type=how_to&platform=perplexity].sources_per_answer")), color: PLATFORMS.perplexity.color, source: "question_types.json" },
      ];
    }
    case "domain-types": {
      return [
        { label: "Share of citations, commercial sites", value: `${fmt1(getNumber("domain_types", "groups[domain_type=commercial&platform=all].share_of_citations.value"))}%`, source: "domain_types.json" },
        { label: "Top-source rate, encyclopedia pages", value: `${fmt1(getEstimate("domain_types", "groups[domain_type=encyclopedia&platform=all].top_source_rate").value)}%`, n: ci("domain_types", "groups[domain_type=encyclopedia&platform=all].top_source_rate"), source: "domain_types.json" },
        { label: "Top-source rate, news media", value: `${fmt1(getEstimate("domain_types", "groups[domain_type=news_media&platform=all].top_source_rate").value)}%`, n: ci("domain_types", "groups[domain_type=news_media&platform=all].top_source_rate"), source: "domain_types.json" },
      ];
    }
    case "industries": {
      const news = getEstimate("industries", "groups[category=news].format_lift_pct.definition.lift");
      const tech = getEstimate("industries", "groups[category=technology].median_words");
      const newsWords = getEstimate("industries", "groups[category=news].median_words");
      return [
        { label: "Definition lift in news", value: `${fmt2(news.value)}x`, n: ci("industries", "groups[category=news].format_lift_pct.definition.lift", 2), source: "industries.json" },
        { label: "Median words of a cited technology page", value: int(tech.value), n: ci("industries", "groups[category=technology].median_words", 0), source: "industries.json" },
        { label: "Median words of a cited news page", value: int(newsWords.value), n: ci("industries", "groups[category=news].median_words", 0), source: "industries.json" },
      ];
    }
    case "structure": {
      return [
        { label: "Headings per 1k vs influence, within band", value: fmt2(getNumber("structure", "metrics[metric=headings_per_1k].within_band_spearman_weighted")), unit: "Spearman rho", source: "structure.json" },
        { label: "Tables vs influence, within band", value: fmt2(getNumber("structure", "metrics[metric=tables].within_band_spearman_weighted")), unit: "Spearman rho", source: "structure.json" },
        { label: "Words per paragraph vs influence, within band", value: fmt2(getNumber("structure", "metrics[metric=words_per_paragraph].within_band_spearman_weighted")), unit: "Spearman rho", source: "structure.json" },
      ];
    }
    case "unreadable": {
      return [
        { label: "Citations with no usable text", value: `${fmt1(getEstimate("unreadable", "by_platform[platform=all].unreadable").value)}%`, n: ci("unreadable", "by_platform[platform=all].unreadable"), source: "unreadable.json" },
        { label: "Of which the fetch failed", value: `${fmt1(getEstimate("unreadable", "by_platform[platform=all].fetch_failed").value)}%`, n: ci("unreadable", "by_platform[platform=all].fetch_failed"), source: "unreadable.json" },
        { label: "User-content platforms unreadable", value: `${fmt1(getEstimate("unreadable", "by_domain_type[domain_type=ugc_platform].unreadable").value)}%`, n: ci("unreadable", "by_domain_type[domain_type=ugc_platform].unreadable"), source: "unreadable.json" },
      ];
    }
    case "top-source": {
      const longer = getEstimate("top_vs_rest", "groups[platform=all].within_answer.top_is_longer_than_median_of_rest");
      const formats = getEstimate("top_vs_rest", "groups[platform=all].within_answer.top_has_more_formats_than_median_of_rest");
      const words = getEstimate("top_vs_rest", "groups[platform=all].features.words.diff");
      return [
        { label: "Answers where the top source is the longer page", value: `${fmt1(longer.value)}%`, n: ci("top_vs_rest", "groups[platform=all].within_answer.top_is_longer_than_median_of_rest"), source: "top_vs_rest.json" },
        { label: "Answers where the top source has more formats", value: `${fmt1(formats.value)}%`, n: ci("top_vs_rest", "groups[platform=all].within_answer.top_has_more_formats_than_median_of_rest"), source: "top_vs_rest.json" },
        { label: "Extra words, top source vs the rest (median)", value: signed(words.value, 0), n: ci("top_vs_rest", "groups[platform=all].features.words.diff", 0), source: "top_vs_rest.json" },
      ];
    }
    case "model": {
      return [
        { label: "Variance explained by the linear model", value: fmt2(getNumber("model_summary", "linear.r2")), unit: "R squared", n: `${int(getNumber("model_summary", "n"))} pages`, source: "model_summary.json" },
        { label: "Base rate of being the top source", value: `${fmt1(getNumber("model_summary", "logistic.base_rate") * 100)}%`, source: "model_summary.json" },
        { label: "Precision when the model says 'top source'", value: `${fmt1(getNumber("model_summary", "logistic.precision") * 100)}%`, n: `at the base-rate threshold`, source: "model_summary.json" },
      ];
    }
    default:
      return [];
  }
}

export { get };
