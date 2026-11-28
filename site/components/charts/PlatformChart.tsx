import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import type { PlatformSummary } from "@/lib/benchmarks";
import { BarsWithCI } from "./BarsWithCI";

/**
 * Two bar lists, one hue per platform, server rendered. Replaced the Recharts
 * version on 2026-11-28: the chart chunk was 110 KB with half unused and
 * painted only after hydration (docs/seo-geo.md).
 */
export function PlatformChart({ data }: { data: PlatformSummary[] }) {
  const rows = data.map((d) => ({ label: PLATFORMS[d.platform as PlatformKey].label, color: PLATFORMS[d.platform as PlatformKey].color, sources: d.sources_per_answer, influence: d.median_influence }));
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <p className="mb-2 text-sm font-medium">Sources per answer</p>
        <BarsWithCI rows={rows.map((r) => ({ label: r.label, value: r.sources, color: r.color }))} max={20} digits={1} />
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Median influence score</p>
        <BarsWithCI rows={rows.map((r) => ({ label: r.label, value: r.influence, color: r.color }))} max={0.3} digits={3} />
      </div>
    </div>
  );
}
