import type { Metadata } from "next";
import { ChartFrame } from "@/components/ChartFrame";
import { FindingLayout } from "@/components/FindingLayout";
import { PlatformChart } from "@/components/charts/PlatformChart";
import { platformSummary } from "@/lib/benchmarks";
import { findingBySlug, PLATFORMS } from "@/lib/findings";

const finding = findingBySlug("platforms")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function PlatformsPage() {
  const rows = platformSummary.map((p) => [PLATFORMS[p.platform].label, p.answers, p.citations, p.sources_per_answer.toFixed(1), p.median_influence.toFixed(3)]);
  return (
    <FindingLayout finding={finding} cta={{ href: "/", label: "Check your page" }}>
      <ChartFrame
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel="Two bar charts. Sources per answer: ChatGPT 7.4, Google AI Overviews 15.1, Perplexity 17.5. Median influence score: ChatGPT 0.25, Google 0.03, Perplexity 0.02."
        table={{ columns: ["Platform", "Answers", "Citations", "Sources per answer", "Median influence"], rows }}
      >
        <PlatformChart data={platformSummary} />
      </ChartFrame>
    </FindingLayout>
  );
}
