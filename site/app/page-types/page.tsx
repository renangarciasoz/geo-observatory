import type { Metadata } from "next";
import { ChartCard } from "@/components/cards";
import { PostLayout } from "@/components/PostLayout";
import { PageTypesChart } from "@/components/charts/PageTypesChart";
import { pageTypes } from "@/lib/benchmarks";
import { findingBySlug } from "@/lib/findings";

const finding = findingBySlug("page-types")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function PageTypesPage() {
  const rows = pageTypes.map((p) => [p.cluster, Math.round(p.influence * 100), Math.round(p.words), p.headings.toFixed(1), Math.round(p.dr)]);
  const described = [...pageTypes]
    .sort((a, b) => b.influence - a.influence)
    .map((p) => `${p.cluster} ${Math.round(p.influence * 100)}th`)
    .join(", ");
  return (
    <PostLayout finding={finding} cta={{ href: "/", label: "See which type your page is closest to" }}>
      <ChartCard
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel={`Three page types ranked by average influence percentile: ${described}.`}
        table={{ columns: ["Page type", "Average influence percentile", "Median words", "Headings per 1,000 words", "Median Domain Rating"], rows }}
        source="Source: GEO Citation Lab (CC BY 4.0). k-means on pages with text and a Domain Rating."
      >
        <PageTypesChart data={pageTypes} />
      </ChartCard>
    </PostLayout>
  );
}
