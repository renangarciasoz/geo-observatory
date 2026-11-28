import type { LengthCurvePoint } from "@/lib/benchmarks";
import { LENGTH_BANDS } from "@/lib/features";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";

/**
 * Median influence percentile by length band, one line per platform, as
 * plain SVG with the platform named at the end of its line and a legend.
 * Server rendered; nothing to hydrate (no Recharts since 2026-11-28,
 * docs/seo-geo.md).
 */
export function LengthChart({ data }: { data: LengthCurvePoint[] }) {
  const width = 640;
  const height = 300;
  const left = 36;
  const right = 110;
  const top = 16;
  const bottom = 36;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const x = (i: number) => left + (i / (LENGTH_BANDS.length - 1)) * plotW;
  const y = (pct: number) => top + (1 - pct / 100) * plotH;
  const keys = Object.keys(PLATFORMS) as PlatformKey[];
  const series = keys.map((key) => ({
    key,
    label: PLATFORMS[key].label,
    color: PLATFORMS[key].color,
    points: LENGTH_BANDS.map((band, i) => {
      const d = data.find((r) => r.platform === key && r.length_band === band);
      return d ? { i, v: d.median_pct * 100 } : null;
    }).filter((p): p is { i: number; v: number } => p !== null),
  }));

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" aria-hidden="true">
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {t}
            </text>
          </g>
        ))}
        {LENGTH_BANDS.map((band, i) => (
          <text key={band} x={x(i)} y={height - 12} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {band}
          </text>
        ))}
        {series.map((s) => {
          const d = s.points.map((p, j) => `${j === 0 ? "M" : "L"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
          const last = s.points[s.points.length - 1];
          return (
            <g key={s.key}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
              {s.points.map((p) => (
                <circle key={p.i} cx={x(p.i)} cy={y(p.v)} r="3.5" fill={s.color} stroke="var(--surface)" strokeWidth="1.5" />
              ))}
              {last && (
                <text x={x(last.i) + 10} y={y(last.v) + 4} fontSize="12" fill={s.color}>
                  {s.label}
                </text>
              )}
            </g>
          );
        })}
        <text x={left} y={top - 4} fontSize="11" fill="var(--muted)">
          median influence percentile
        </text>
      </svg>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
        <li>x axis: words per page</li>
      </ul>
    </div>
  );
}
