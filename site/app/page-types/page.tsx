import type { Metadata } from "next";
import { ChartFrame } from "@/components/ChartFrame";
import { FindingLayout } from "@/components/FindingLayout";
import { PageTypesChart } from "@/components/charts/PageTypesChart";
import { pageTypes } from "@/lib/benchmarks";
import { findingBySlug } from "@/lib/findings";

const finding = findingBySlug("page-types")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function PageTypesPage() {
  const rows = pageTypes.map((p) => [p.cluster, Math.round(p.influence * 100), Math.round(p.words), p.headings.toFixed(1), Math.round(p.dr)]);
  return (
    <FindingLayout finding={finding} cta={{ href: "/", label: "See which type your page is closest to" }}>
      <ChartFrame
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel="Three page types ranked by average influence percentile. Focused, smaller sites 73rd. Long reference articles 71st. Thin pages 58th."
        table={{ columns: ["Page type", "Average influence percentile", "Median words", "Headings per 1,000 words", "Median Domain Rating"], rows }}
        source="Source: GEO Citation Lab (CC BY 4.0). k-means on 11,602 pages with text and a Domain Rating."
      >
        <PageTypesChart data={pageTypes} />
      </ChartFrame>
    </FindingLayout>
  );
}
