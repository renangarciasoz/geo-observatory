import type { Metadata } from "next";
import { ChartFrame } from "@/components/ChartFrame";
import { FindingLayout } from "@/components/FindingLayout";
import { SeoChart } from "@/components/charts/SeoChart";
import { drCorrelation } from "@/lib/benchmarks";
import { findingBySlug, PLATFORMS } from "@/lib/findings";

const finding = findingBySlug("seo")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function SeoPage() {
  const rows = drCorrelation.map((d) => [PLATFORMS[d.platform].label, d.cor_dr_influence.toFixed(2)]);
  const described = drCorrelation.map((d) => `${PLATFORMS[d.platform].label} ${d.cor_dr_influence.toFixed(2)}`).join(", ");
  return (
    <FindingLayout finding={finding} cta={{ href: "/", label: "Check your page" }}>
      <ChartFrame
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel={`Bar chart of the correlation between Domain Rating and influence percentile, all slightly negative: ${described}.`}
        table={{ columns: ["Platform", "Correlation"], rows }}
        source="Source: GEO Citation Lab (CC BY 4.0). Pages with text only, Domain Rating from DataForSEO rescaled to 0 to 100."
      >
        <SeoChart data={drCorrelation} />
      </ChartFrame>
    </FindingLayout>
  );
}
