import type { FormatEffect } from "@/lib/benchmarks";

const LABELS: Record<string, string> = {
  numbers: "Numbers",
  definition: "Definition",
  howto: "How-to steps",
  comparison: "Comparison",
  "qa format": "Q&A format",
};

/**
 * Dot and interval chart as plain SVG: one row per format, the model estimate
 * as a dot and the 95% confidence interval as a line, with a zero line.
 * No client JavaScript needed.
 */
export function FormatEffectsChart({ data }: { data: FormatEffect[] }) {
  const rows = [...data].sort((a, b) => b.estimate - a.estimate);
  const width = 640;
  const labelW = 130;
  const rowH = 40;
  const top = 24;
  const height = top + rows.length * rowH + 28;
  const min = -4;
  const max = 4;
  const x = (v: number) => labelW + ((v - min) / (max - min)) * (width - labelW - 24);
  const ticks = [-4, -2, 0, 2, 4];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" aria-hidden="true">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={top - 6} y2={height - 24} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : "2 4"} />
          <text x={x(t)} y={height - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {t > 0 ? `+${t}` : t}
          </text>
        </g>
      ))}
      <line x1={x(0)} x2={x(0)} y1={top - 6} y2={height - 24} stroke="var(--muted)" />
      {rows.map((r, i) => {
        const cy = top + i * rowH + rowH / 2;
        const significant = r["p.value"] < 0.05;
        return (
          <g key={r.term}>
            <text x={labelW - 12} y={cy + 4} textAnchor="end" fontSize="13" fill="var(--text)">
              {LABELS[r.term] ?? r.term}
            </text>
            <line x1={x(r["conf.low"])} x2={x(r["conf.high"])} y1={cy} y2={cy} stroke="var(--text)" strokeWidth="2" />
            <circle cx={x(r.estimate)} cy={cy} r="6" fill={significant ? "var(--accent)" : "var(--surface)"} stroke="var(--text)" strokeWidth="2" />
            <text x={x(r["conf.high"]) + 10} y={cy + 4} fontSize="12" fill="var(--muted)">
              {r.estimate > 0 ? "+" : ""}
              {r.estimate.toFixed(1)}
            </text>
          </g>
        );
      })}
      <text x={width - 24} y={top - 10} textAnchor="end" fontSize="11" fill="var(--muted)">
        percentile points, filled = p &lt; 0.05
      </text>
    </svg>
  );
}
