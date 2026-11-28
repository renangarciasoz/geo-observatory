/**
 * One metric against the top sources: the shaded band is their middle half
 * (25th to 75th percentile), the tick their median, the dot is the page.
 * Values are also written as text, so nothing depends on the drawing.
 */
import type { Quartiles } from "@/lib/benchmarks";

export type ValueFormat = "int" | "one" | "ratio";

export function fmtValue(value: number, format: ValueFormat): string {
  if (format === "ratio") return `${Math.round(value * 100)}%`;
  if (format === "one") return value.toFixed(1);
  return Math.round(value).toLocaleString("en-US");
}

interface Props {
  value: number;
  top: Quartiles;
  format: ValueFormat;
  /** A second dot for a previous value, drawn hollow. */
  previous?: number | null;
  label: string;
}

export function RangeBar({ value, top, format, previous = null, label }: Props) {
  const points = [top.p25, top.p75, value, previous ?? value];
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const pad = (hi - lo) * 0.15 || Math.max(1, Math.abs(hi) * 0.2);
  const min = Math.max(0, lo - pad);
  const max = hi + pad;
  const x = (v: number) => 4 + ((v - min) / (max - min)) * 92;
  const text = `${label}: ${fmtValue(value, format)}. Top sources' middle half ${fmtValue(top.p25, format)} to ${fmtValue(top.p75, format)}, median ${fmtValue(top.p50, format)}.`;

  return (
    <div className="w-full">
      <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="h-5 w-full" role="img" aria-label={text}>
        <rect x={x(top.p25)} y="6" width={Math.max(x(top.p75) - x(top.p25), 0.8)} height="6" rx="1.5" className="fill-border" />
        <rect x={x(top.p50) - 0.35} y="3" width="0.7" height="12" className="fill-muted" />
        {previous !== null && <circle cx={x(previous)} cy="9" r="3" fill="var(--surface)" stroke="var(--muted)" strokeWidth="1.2" />}
        <g className="dot-move" style={{ transform: `translateX(${x(value)}px)` }}>
          <circle cx="0" cy="9" r="3.6" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.2" />
        </g>
      </svg>
      <div className="flex justify-between font-mono text-[10px] tabular text-muted" aria-hidden="true">
        <span>{fmtValue(top.p25, format)}</span>
        <span>median {fmtValue(top.p50, format)}</span>
        <span>{fmtValue(top.p75, format)}</span>
      </div>
    </div>
  );
}
