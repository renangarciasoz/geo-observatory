import type { Metadata } from "next";
import { ChartCard } from "@/components/cards";
import { PostLayout } from "@/components/PostLayout";
import { LengthChart } from "@/components/charts/LengthChart";
import { lengthCurve } from "@/lib/benchmarks";
import { findingBySlug, PLATFORMS } from "@/lib/findings";

const finding = findingBySlug("length")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function LengthPage() {
  const rows = lengthCurve.map((d) => [PLATFORMS[d.platform].label, d.length_band, Math.round(d.median_pct * 100), d.pages]);
  const first = lengthCurve.filter((d) => d.length_band === "<100").map((d) => Math.round(d.median_pct * 100));
  const last = lengthCurve.filter((d) => d.length_band === "5k+").map((d) => Math.round(d.median_pct * 100));
  return (
    <PostLayout finding={finding} cta={{ href: "/", label: "Check your page's length" }}>
      <ChartCard
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel={`Line chart of median influence percentile by page length for three platforms, rising from ${Math.min(...first)} to ${Math.max(...first)} under 100 words to ${Math.min(...last)} to ${Math.max(...last)} above 5,000 words, with the curve flattening after 2,000 words.`}
        table={{ columns: ["Platform", "Length band (words)", "Median influence percentile", "Pages"], rows }}
      >
        <LengthChart data={lengthCurve} />
      </ChartCard>
    </PostLayout>
  );
}
