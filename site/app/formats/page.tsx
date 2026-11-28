import type { Metadata } from "next";
import { ChartFrame } from "@/components/ChartFrame";
import { FindingLayout } from "@/components/FindingLayout";
import { FormatEffectsChart } from "@/components/charts/FormatEffectsChart";
import { Heatmap } from "@/components/charts/Heatmap";
import { formatEffects, industryLift } from "@/lib/benchmarks";
import { findingBySlug } from "@/lib/findings";

const finding = findingBySlug("formats")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function FormatsPage() {
  const effectRows = formatEffects.map((e) => [e.term, e.estimate.toFixed(1), e["conf.low"].toFixed(1), e["conf.high"].toFixed(1), e["p.value"] < 0.001 ? "<0.001" : e["p.value"].toFixed(3)]);
  const liftRows = industryLift.map((d) => [d.category, d.format, d.lift.toFixed(2)]);
  return (
    <FindingLayout finding={finding} cta={{ href: "/", label: "See which formats your page has" }}>
      <div className="space-y-6">
        <ChartFrame
          title={finding.title}
          subtitle={finding.subtitle}
          ariaLabel="Dot and interval chart of five content formats. Comparison plus 2.5 points and definition plus 2.4 points are clearly above zero. Q&A format plus 0.9 crosses zero. How-to minus 0.9 and numbers minus 2.1 are below zero."
          table={{ columns: ["Format", "Effect (points)", "95% low", "95% high", "p-value"], rows: effectRows }}
          source="Source: GEO Citation Lab (CC BY 4.0). Linear model on influence percentile with length, Domain Rating, structure, platform, industry and domain type as controls, 11,602 pages."
        >
          <FormatEffectsChart data={formatEffects} />
        </ChartFrame>
        <ChartFrame
          title="What works depends on the industry"
          subtitle="Raw lift in median influence from having each format, by industry"
          ariaLabel="Heatmap of six industries by five formats. News has the largest lifts: numbers 5.7x and definitions 4.8x. Finance is next at 2 to 2.6x. Commerce, local, technology and healthcare are 1.1 to 1.8x. Q&A format is near or below 1 everywhere."
          table={{ columns: ["Industry", "Format", "Lift"], rows: liftRows }}
          source="Source: GEO Citation Lab (CC BY 4.0). Raw lift, platforms pooled, not adjusted for page length."
        >
          <Heatmap data={industryLift} />
        </ChartFrame>
      </div>
    </FindingLayout>
  );
}
