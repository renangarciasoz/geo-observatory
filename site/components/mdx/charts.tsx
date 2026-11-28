/**
 * Chart registry for posts: <Chart id="..." />. Every chart is a ChartCard
 * whose title states the finding and whose numbers come from lib/data.ts.
 */
import type { ReactNode } from "react";
import { ChartCard } from "@/components/cards";
import { BarsWithCI, type BarRow } from "@/components/charts/BarsWithCI";
import { FormatEffectsChart } from "@/components/charts/FormatEffectsChart";
import { Heatmap } from "@/components/charts/Heatmap";
import { LengthChart } from "@/components/charts/LengthChart";
import { PageTypesChart } from "@/components/charts/PageTypesChart";
import { PlatformChart } from "@/components/charts/PlatformChart";
import { SeoChart } from "@/components/charts/SeoChart";
import { drCorrelation, formatEffects, industryLift, lengthCurve, pageTypes, platformSummary } from "@/lib/benchmarks";
import { get } from "@/lib/data";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";

type Est = { value: number; lo: number | null; hi: number | null };
const pl = (k: string) => PLATFORMS[k as PlatformKey]?.label ?? k;
const pc = (k: string) => PLATFORMS[k as PlatformKey]?.color;
const f1 = (v: number) => v.toFixed(1);
const RESEARCH_SOURCE = "Source: GEO Citation Lab (CC BY 4.0). Bootstrap 95% CIs, 1,000 resamples, groups under 30 suppressed; site/scripts/research.";

export const CHARTS: Record<string, () => ReactNode> = {
  platforms: () => {
    const rows = platformSummary.map((p) => [pl(p.platform), p.answers, p.citations, f1(p.sources_per_answer), p.median_influence.toFixed(3)]);
    const c = platformSummary.find((p) => p.platform === "chatgpt");
    const x = platformSummary.find((p) => p.platform === "perplexity");
    return (
      <ChartCard
        title="ChatGPT cites fewer sources and leans harder on each"
        subtitle="Sources per answer and median influence score, by platform"
        takeaway={c && x ? `ChatGPT cites about ${f1(c.sources_per_answer)} sources per answer against ${f1(x.sources_per_answer)} on Perplexity, so each ChatGPT source carries more of the answer.` : "Fewer sources per answer means each one carries more of the answer."}
        ariaLabel={platformSummary.map((p) => `${pl(p.platform)}: ${f1(p.sources_per_answer)} sources per answer, median influence ${p.median_influence.toFixed(2)}`).join("; ")}
        table={{ columns: ["Platform", "Answers", "Citations", "Sources per answer", "Median influence"], rows }}
      >
        <PlatformChart data={platformSummary} />
      </ChartCard>
    );
  },
  seo: () => (
    <ChartCard
      title="Domain Rating is slightly negatively related to influence on every platform"
      subtitle="Correlation between Domain Rating and influence percentile, within platform, pages with text"
      takeaway="On all three platforms the correlation is below zero: a higher Domain Rating does not come with more influence once a page is cited."
      ariaLabel={drCorrelation.map((d) => `${pl(d.platform)} ${d.cor_dr_influence.toFixed(2)}`).join(", ")}
      table={{ columns: ["Platform", "Correlation"], rows: drCorrelation.map((d) => [pl(d.platform), d.cor_dr_influence.toFixed(2)]) }}
      source="Source: GEO Citation Lab (CC BY 4.0). Domain Rating from DataForSEO, rescaled to 0 to 100."
    >
      <SeoChart data={drCorrelation} />
    </ChartCard>
  ),
  length: () => (
    <ChartCard
      title="Longer pages carry more weight, and the curve flattens after 2,000 words"
      subtitle="Median influence percentile by page length, per platform"
      takeaway="Each step up in length band raises the median influence percentile on all three platforms, with smaller steps past 2,000 words."
      ariaLabel="Line chart rising with page length on all three platforms, flattening after 2,000 words."
      table={{ columns: ["Platform", "Length band", "Median influence percentile", "Pages"], rows: lengthCurve.map((d) => [pl(d.platform), d.length_band, Math.round(d.median_pct * 100), d.pages]) }}
    >
      <LengthChart data={lengthCurve} />
    </ChartCard>
  ),
  formats: () => (
    <ChartCard
      title="At a fixed length, only definitions and comparisons help"
      subtitle="Effect of each content format on influence percentile, 95% confidence intervals"
      takeaway="A definition or a comparison adds a few points at a fixed length; numbers and how-to steps take a few away; Q&A formatting makes no measurable difference."
      ariaLabel={formatEffects.map((e) => `${e.term} ${e.estimate > 0 ? "+" : ""}${e.estimate.toFixed(1)}`).join(", ")}
      table={{ columns: ["Format", "Effect (points)", "95% low", "95% high", "p-value"], rows: formatEffects.map((e) => [e.term, f1(e.estimate), f1(e["conf.low"]), f1(e["conf.high"]), e["p.value"] < 0.001 ? "<0.001" : e["p.value"].toFixed(3)]) }}
      source="Source: GEO Citation Lab (CC BY 4.0). Linear model on influence percentile with length, Domain Rating, structure, platform, industry and domain type as controls."
    >
      <FormatEffectsChart data={formatEffects} />
    </ChartCard>
  ),
  "industry-heatmap": () => (
    <ChartCard
      title="What works depends on the industry"
      subtitle="Raw lift in median influence from having each format, by industry"
      takeaway="The same format lifts influence in one industry and does nothing in another, so industry comes before format."
      ariaLabel="Heatmap of six industries by five formats; news has the largest lifts."
      table={{ columns: ["Industry", "Format", "Lift"], rows: industryLift.map((d) => [d.category, d.format, d.lift.toFixed(2)]) }}
      source="Source: GEO Citation Lab (CC BY 4.0). Raw lift on the influence score, platforms pooled, not adjusted for page length."
    >
      <Heatmap data={industryLift} />
    </ChartCard>
  ),
  "page-types": () => (
    <ChartCard
      title="A focused page from a small site holds its own"
      subtitle="Average influence percentile by page type, k-means with k = 3"
      takeaway="The focused page type sits highest on average despite having the lowest Domain Rating of the three."
      ariaLabel={[...pageTypes].sort((a, b) => b.influence - a.influence).map((p) => `${p.cluster} ${Math.round(p.influence * 100)}th`).join(", ")}
      table={{ columns: ["Page type", "Average influence percentile", "Median words", "Headings per 1k", "Median DR"], rows: pageTypes.map((p) => [p.cluster, Math.round(p.influence * 100), Math.round(p.words), p.headings.toFixed(1), Math.round(p.dr)]) }}
    >
      <PageTypesChart data={pageTypes} />
    </ChartCard>
  ),

  "question-types-influence": () => {
    const groups = (get("question_types", "groups") as Record<string, unknown>[]).filter((g) => g.platform === "all");
    const rows: BarRow[] = groups
      .map((g) => ({ label: String(g.question_type), e: g.median_influence_pct as Est, n: g.citations as number }))
      .sort((a, b) => b.e.value - a.e.value)
      .map((g) => ({ label: g.label, value: g.e.value, lo: g.e.lo, hi: g.e.hi, note: `n = ${g.n.toLocaleString("en-US")}` }));
    return (
      <ChartCard
        title="Pages cited for 'why' and 'how to' questions sit higher than pages cited for 'what is'"
        subtitle="Median influence percentile by question type, platforms pooled, with 95% CIs"
        takeaway="Pages cited for 'why' and 'how to' questions carry more of the answer than pages cited for 'what is' questions; the middle types overlap."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}`).join(", ")}
        table={{ columns: ["Question type", "Median influence percentile", "95% low", "95% high", "Citations"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} max={100} />
      </ChartCard>
    );
  },
  "question-types-sources": () => {
    const groups = (get("question_types", "groups") as Record<string, unknown>[]).filter((g) => g.platform !== "all");
    const types = Array.from(new Set(groups.map((g) => String(g.question_type))));
    const rows: BarRow[] = [];
    for (const t of types) for (const g of groups.filter((x) => x.question_type === t)) rows.push({ label: `${t} · ${pl(String(g.platform))}`, value: g.sources_per_answer as number, color: pc(String(g.platform)) });
    return (
      <ChartCard
        title="Sources per answer depend on the platform far more than on the question"
        subtitle="Sources per answer by question type and platform"
        takeaway="Within every question type the platform order is the same: ChatGPT cites the fewest sources and Perplexity the most."
        ariaLabel="Bars grouped by question type; within each, ChatGPT is lowest and Perplexity highest."
        table={{ columns: ["Question type and platform", "Sources per answer"], rows: rows.map((r) => [r.label, f1(r.value)]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} max={20} />
      </ChartCard>
    );
  },
  "domain-types-share": () => {
    const groups = (get("domain_types", "groups") as Record<string, unknown>[]).filter((g) => g.platform === "all");
    const rows: BarRow[] = groups
      .map((g) => ({ label: String(g.domain_type), value: (g.share_of_citations as Est).value, note: `n = ${(g.citations as number).toLocaleString("en-US")}` }))
      .sort((a, b) => b.value - a.value);
    return (
      <ChartCard
        title="Commercial sites are most of what gets cited"
        subtitle="Share of all citations by domain type"
        takeaway="Commercial sites account for the largest share of all citations; every other domain type is a small slice on its own."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Domain type", "Share of citations (%)", "Citations"], rows: rows.map((r) => [r.label, f1(r.value), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={70} />
      </ChartCard>
    );
  },
  "domain-types-top": () => {
    const groups = (get("domain_types", "groups") as Record<string, unknown>[]).filter((g) => g.platform === "all" && g.top_source_rate);
    const rows: BarRow[] = groups
      .map((g) => ({ label: String(g.domain_type), e: g.top_source_rate as Est, n: g.n_with_content as number }))
      .sort((a, b) => b.e.value - a.e.value)
      .map((g) => ({ label: g.label, value: g.e.value, lo: g.e.lo, hi: g.e.hi, note: `n = ${g.n.toLocaleString("en-US")}` }));
    return (
      <ChartCard
        title="Encyclopedia pages are the number one source most often; news pages least"
        subtitle="Share of cited pages with text that were the number one source of their answer, by domain type, with 95% CIs"
        takeaway="Encyclopedia pages are the top source of their answer more often than any other domain type, and news pages least often."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Domain type", "Top-source rate (%)", "95% low", "95% high", "Pages with text"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={20} />
      </ChartCard>
    );
  },
  "industries-lift": () => {
    const groups = (get("industries", "groups") as Record<string, unknown>[]).filter((g) => g.category !== "all");
    const rows: BarRow[] = groups.map((g) => {
      const lift = (g.format_lift_pct as Record<string, { lift: Est } | null>).definition;
      return { label: String(g.category), value: lift?.lift.value ?? 0, lo: lift?.lift.lo, hi: lift?.lift.hi };
    });
    return (
      <ChartCard
        title="A definition lifts influence in every industry, most in news"
        subtitle="Median influence percentile with a definition divided by the median without one, by industry, 95% CIs"
        takeaway="Having a definition goes with a higher median influence in every industry, with the largest lift in news."
        ariaLabel={rows.map((r) => `${r.label} ${r.value.toFixed(2)}x`).join(", ")}
        table={{ columns: ["Industry", "Lift", "95% low", "95% high"], rows: rows.map((r) => [r.label, r.value.toFixed(2), (r.lo ?? NaN).toFixed(2), (r.hi ?? NaN).toFixed(2)]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="x" digits={2} max={2} />
      </ChartCard>
    );
  },
  "structure-rho": () => {
    const metrics = get("structure", "metrics") as Record<string, unknown>[];
    const rows: BarRow[] = metrics.map((m) => ({ label: String(m.metric).replace(/_/g, " "), value: m.within_band_spearman_weighted as number }));
    return (
      <ChartCard
        title="Inside a length band, structure barely moves influence"
        subtitle="Spearman correlation with the influence percentile, averaged over length bands"
        takeaway="Inside a length band, no structure metric moves the influence percentile by much; every correlation is small."
        ariaLabel={rows.map((r) => `${r.label} ${r.value.toFixed(2)}`).join(", ")}
        table={{ columns: ["Metric", "Within-band Spearman rho"], rows: rows.map((r) => [r.label, r.value.toFixed(3)]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} digits={2} max={0.5} zero />
      </ChartCard>
    );
  },
  "structure-bands": () => {
    const metric = (get("structure", "metrics") as Record<string, unknown>[]).find((m) => m.metric === "headings_per_1k")!;
    const bands = metric.bands as Record<string, unknown>[];
    const rows: BarRow[] = bands.map((b) => ({ label: `${b.length_band} words`, value: (b.spearman as Est).value, lo: (b.spearman as Est).lo, hi: (b.spearman as Est).hi, note: `n = ${(b.n as number).toLocaleString("en-US")}` }));
    return (
      <ChartCard
        title="Headings per 1,000 words: a small positive link in every band"
        subtitle="Spearman correlation between headings per 1,000 words and influence percentile, per length band, 95% CIs"
        takeaway="Headings per 1,000 words has a small positive link with influence in every length band, never a large one."
        ariaLabel={rows.map((r) => `${r.label} ${r.value.toFixed(2)}`).join(", ")}
        table={{ columns: ["Length band", "Spearman rho", "95% low", "95% high", "Pages"], rows: rows.map((r) => [r.label, r.value.toFixed(3), (r.lo ?? NaN).toFixed(3), (r.hi ?? NaN).toFixed(3), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} digits={2} max={0.5} zero />
      </ChartCard>
    );
  },
  "unreadable-platform": () => {
    const groups = get("unreadable", "by_platform") as Record<string, unknown>[];
    const rows: BarRow[] = groups.map((g) => ({ label: g.platform === "all" ? "All platforms" : pl(String(g.platform)), value: (g.unreadable as Est).value, lo: (g.unreadable as Est).lo, hi: (g.unreadable as Est).hi, color: pc(String(g.platform)), note: `n = ${(g.n as number).toLocaleString("en-US")}` }));
    return (
      <ChartCard
        title="About three in ten cited pages could not be read as text"
        subtitle="Share of citations with no usable text, by platform, 95% CIs"
        takeaway="Roughly three in ten cited pages had no usable text, and the share is similar on every platform."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Platform", "Unreadable (%)", "95% low", "95% high", "Citations"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={50} />
      </ChartCard>
    );
  },
  "unreadable-reasons": () => {
    const all = (get("unreadable", "by_platform") as Record<string, unknown>[]).find((g) => g.platform === "all")!;
    const rows: BarRow[] = (["fetch_failed", "video", "empty"] as const).map((k) => ({ label: k.replace("_", " "), value: (all[k] as Est).value, lo: (all[k] as Est).lo, hi: (all[k] as Est).hi }));
    return (
      <ChartCard
        title="Most unreadable pages blocked the fetch; video is second"
        subtitle="Why a cited page had no text, share of all citations, 95% CIs"
        takeaway="Most unreadable pages blocked the fetch, video pages are the second reason, and empty pages are rare."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Reason", "Share of citations (%)", "95% low", "95% high"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN)]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={30} />
      </ChartCard>
    );
  },
  "unreadable-domain-types": () => {
    const groups = get("unreadable", "by_domain_type") as Record<string, unknown>[];
    const rows: BarRow[] = groups.map((g) => ({ label: String(g.domain_type), value: (g.unreadable as Est).value, lo: (g.unreadable as Est).lo, hi: (g.unreadable as Est).hi, note: `n = ${(g.n as number).toLocaleString("en-US")}` })).sort((a, b) => b.value - a.value);
    return (
      <ChartCard
        title="User-content platforms are almost never readable; encyclopedias almost always are"
        subtitle="Share of citations with no usable text, by domain type, 95% CIs"
        takeaway="User-content platforms are almost never readable by a plain crawler, while encyclopedias almost always are."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Domain type", "Unreadable (%)", "95% low", "95% high", "Citations"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN), r.note ?? ""]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={100} />
      </ChartCard>
    );
  },
  "top-vs-rest-within": () => {
    const groups = get("top_vs_rest", "groups") as Record<string, unknown>[];
    const rows: BarRow[] = [];
    for (const g of groups) {
      const w = g.within_answer as Record<string, Est | number>;
      const label = g.platform === "all" ? "All platforms" : pl(String(g.platform));
      rows.push({ label: `${label} · longer`, value: (w.top_is_longer_than_median_of_rest as Est).value, lo: (w.top_is_longer_than_median_of_rest as Est).lo, hi: (w.top_is_longer_than_median_of_rest as Est).hi, color: pc(String(g.platform)) });
      rows.push({ label: `${label} · more formats`, value: (w.top_has_more_formats_than_median_of_rest as Est).value, lo: (w.top_has_more_formats_than_median_of_rest as Est).lo, hi: (w.top_has_more_formats_than_median_of_rest as Est).hi, color: pc(String(g.platform)) });
    }
    return (
      <ChartCard
        title="The number one source is usually the longer page in its answer, not the one with more formats"
        subtitle="Share of answers where the top source beats the median of the other cited pages, 95% CIs; 50% means no difference"
        takeaway="The number one source is the longer page in its answer far more often than chance; having more formats does not set it apart."
        ariaLabel={rows.map((r) => `${r.label} ${f1(r.value)}%`).join(", ")}
        table={{ columns: ["Comparison", "Share of answers (%)", "95% low", "95% high"], rows: rows.map((r) => [r.label, f1(r.value), f1(r.lo ?? NaN), f1(r.hi ?? NaN)]) }}
        source={RESEARCH_SOURCE}
      >
        <BarsWithCI rows={rows} unit="%" max={100} />
      </ChartCard>
    );
  },
  "top-vs-rest-features": () => {
    const all = (get("top_vs_rest", "groups") as Record<string, unknown>[]).find((g) => g.platform === "all")!;
    const feats = all.features as Record<string, { median_top: number; median_rest: number; diff: Est }>;
    const keys = ["words", "headings_per_1k", "links", "lists", "title_question_match", "domain_rating", "path_depth"];
    const rows = keys.map((k) => [k.replace(/_/g, " "), feats[k].median_top, feats[k].median_rest, `${feats[k].diff.value > 0 ? "+" : ""}${feats[k].diff.value}`, `${feats[k].diff.lo} to ${feats[k].diff.hi}`]);
    return (
      <ChartCard
        title="Top sources are longer; on everything else they look like the other cited pages"
        subtitle="Median for the number one source vs the other cited pages, pages with text, 95% CI of the difference"
        takeaway="Top sources are longer than the other cited pages; on headings, links, lists, title match, Domain Rating and path depth the medians are nearly the same."
        ariaLabel="Table of medians: top sources have about 640 more words; the other differences are near zero."
        source={RESEARCH_SOURCE}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                {["Feature", "Median, top", "Median, rest", "Difference", "95% CI"].map((c) => (
                  <th key={c} className="py-1 pr-3 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono tabular">
              {rows.map((r) => (
                <tr key={String(r[0])} className="border-t border-border">
                  {r.map((c, i) => (
                    <td key={i} className="py-1 pr-3">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    );
  },
  "model-coefficients": () => {
    const coefs = get("model_summary", "linear.coefficients") as { term: string; estimate: number; lo: number; hi: number; p: number }[];
    const shown = coefs.filter((c) => !c.term.startsWith("category:") && !c.term.startsWith("domain_type:") && !c.term.startsWith("platform:") && c.term !== "(Intercept)");
    const rows: BarRow[] = shown.map((c) => ({ label: c.term.replace("cit_has_", "has ").replace(/_/g, " "), value: c.estimate, lo: c.lo, hi: c.hi }));
    return (
      <ChartCard
        title="Length dominates the model; every other effect is a few points"
        subtitle="Linear model coefficients on influence percentile (points), 95% CIs"
        takeaway="Length carries the model; every other coefficient is a few points, and the whole model explains about a fifth of the variation."
        ariaLabel={rows.map((r) => `${r.label} ${r.value > 0 ? "+" : ""}${f1(r.value)}`).join(", ")}
        table={{ columns: ["Term", "Points", "95% low", "95% high", "p"], rows: shown.map((c) => [c.term, f1(c.estimate), f1(c.lo), f1(c.hi), c.p < 0.001 ? "<0.001" : c.p.toFixed(3)]) }}
        source="Source: GEO Citation Lab (CC BY 4.0). Refit of the report's linear model, site/scripts/research; platform, industry and domain type controls not shown."
      >
        <BarsWithCI rows={rows} digits={1} max={15} zero />
      </ChartCard>
    );
  },
};
