import type { Metadata } from "next";
import { ChartCard } from "@/components/cards";
import { PostLayout } from "@/components/PostLayout";
import { PlatformChart } from "@/components/charts/PlatformChart";
import { platformSummary } from "@/lib/benchmarks";
import { findingBySlug, PLATFORMS } from "@/lib/findings";

const finding = findingBySlug("platforms")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function PlatformsPage() {
  const rows = platformSummary.map((p) => [PLATFORMS[p.platform].label, p.answers, p.citations, p.sources_per_answer.toFixed(1), p.median_influence.toFixed(3)]);
  const described = platformSummary.map((p) => `${PLATFORMS[p.platform].label} ${p.sources_per_answer.toFixed(1)} sources per answer, median influence ${p.median_influence.toFixed(2)}`).join("; ");
  return (
    <PostLayout finding={finding} cta={{ href: "/", label: "Check your page" }}>
      <ChartCard
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel={`Two bar charts, sources per answer and median influence score by platform: ${described}.`}
        table={{ columns: ["Platform", "Answers", "Citations", "Sources per answer", "Median influence"], rows }}
      >
        <PlatformChart data={platformSummary} />
      </ChartCard>
    </PostLayout>
  );
}
