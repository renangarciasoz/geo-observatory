import type { Metadata } from "next";
import { ChartFrame } from "@/components/ChartFrame";
import { FindingLayout } from "@/components/FindingLayout";
import { LengthChart } from "@/components/charts/LengthChart";
import { lengthCurve } from "@/lib/benchmarks";
import { findingBySlug, PLATFORMS } from "@/lib/findings";

const finding = findingBySlug("length")!;

export const metadata: Metadata = { title: finding.question, description: finding.short };

export default function LengthPage() {
  const rows = lengthCurve.map((d) => [PLATFORMS[d.platform].label, d.length_band, Math.round(d.median_pct * 100), d.pages]);
  return (
    <FindingLayout finding={finding} cta={{ href: "/", label: "Check your page's length" }}>
      <ChartFrame
        title={finding.title}
        subtitle={finding.subtitle}
        ariaLabel="Line chart of median influence percentile by page length for three platforms. All three rise from about 35 for pages under 100 words to 60 to 80 for pages over 2,000 words. ChatGPT peaks at 2,000 to 5,000 words and dips above 5,000; Google and Perplexity keep rising slowly."
        table={{ columns: ["Platform", "Length band (words)", "Median influence percentile", "Pages"], rows }}
      >
        <LengthChart data={lengthCurve} />
      </ChartFrame>
    </FindingLayout>
  );
}
