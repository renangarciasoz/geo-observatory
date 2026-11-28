import type { Metadata } from "next";
import { ChartCard } from "@/components/cards";
import { PostLayout } from "@/components/PostLayout";
import { FormatEffectsChart } from "@/components/charts/FormatEffectsChart";
import { Heatmap } from "@/components/charts/Heatmap";
import { formatEffects, industryLift } from "@/lib/benchmarks";
import { findingBySlug } from "@/lib/findings";

const finding = findingBySlug("formats")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function FormatsPage() {
  const effectRows = formatEffects.map((e) => [e.term, e.estimate.toFixed(1), e["conf.low"].toFixed(1), e["conf.high"].toFixed(1), e["p.value"] < 0.001 ? "<0.001" : e["p.value"].toFixed(3)]);
  const liftRows = industryLift.map((d) => [d.category, d.format, d.lift.toFixed(2)]);
  const described = formatEffects.map((e) => `${e.term} ${e.estimate > 0 ? "+" : ""}${e.estimate.toFixed(1)}`).join(", ");
  const maxLift = industryLift.reduce((a, b) => (b.lift > a.lift ? b : a));
  return (
    <PostLayout finding={finding} cta={{ href: "/", label: "See which formats your page has" }}>
      <div className="space-y-6">
        <ChartCard
          title={finding.title}
          subtitle={finding.subtitle}
          ariaLabel={`Dot and interval chart of five content formats, effect on influence percentile at fixed length: ${described} points.`}
          table={{ columns: ["Format", "Effect (points)", "95% low", "95% high", "p-value"], rows: effectRows }}
          source="Source: GEO Citation Lab (CC BY 4.0). Linear model on influence percentile with length, Domain Rating, structure, platform, industry and domain type as controls."
        >
          <FormatEffectsChart data={formatEffects} />
        </ChartCard>
        <ChartCard
          title="What works depends on the industry"
          subtitle="Raw lift in median influence from having each format, by industry"
          ariaLabel={`Heatmap of six industries by five formats. The largest lift is ${maxLift.format} in ${maxLift.category} at ${maxLift.lift.toFixed(1)} times.`}
          table={{ columns: ["Industry", "Format", "Lift"], rows: liftRows }}
          source="Source: GEO Citation Lab (CC BY 4.0). Raw lift, platforms pooled, not adjusted for page length."
        >
          <Heatmap data={industryLift} />
        </ChartCard>
      </div>
    </PostLayout>
  );
}
