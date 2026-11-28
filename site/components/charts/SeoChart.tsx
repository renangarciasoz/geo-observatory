import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import type { DrCorrelation } from "@/lib/benchmarks";
import { BarsWithCI } from "./BarsWithCI";

/** Correlation per platform as bars from a zero line, server rendered (no Recharts since 2026-11-28, docs/seo-geo.md). */
export function SeoChart({ data }: { data: DrCorrelation[] }) {
  const rows = data.map((d) => ({ label: PLATFORMS[d.platform as PlatformKey].label, color: PLATFORMS[d.platform as PlatformKey].color, value: d.cor_dr_influence }));
  return <BarsWithCI rows={rows} max={0.1} digits={2} zero />;
}
