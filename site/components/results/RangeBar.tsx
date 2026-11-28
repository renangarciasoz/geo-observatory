/**
 * One metric against the top sources: the shaded band is their middle half
 * (25th to 75th percentile), the tick their median, the dot is the page.
 * Drawn with positioned HTML rather than a stretched SVG so the dot stays
 * round at any width. Values are also written as text, so nothing depends
 * on the drawing.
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
  // 4% to 96% of the track, so a dot at either end is never clipped.
  const x = (v: number) => 4 + ((v - min) / (max - min)) * 92;
  const text = `${label}: ${fmtValue(value, format)}. Top sources' middle half ${fmtValue(top.p25, format)} to ${fmtValue(top.p75, format)}, median ${fmtValue(top.p50, format)}.`;

  return (
    <div className="w-full">
      <div className="relative h-5 w-full" role="img" aria-label={text}>
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-border"
          style={{ left: `${x(top.p25)}%`, width: `${Math.max(x(top.p75) - x(top.p25), 0.8)}%` }}
        />
        <div className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted" style={{ left: `${x(top.p50)}%` }} />
        {previous !== null && (
          <div
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-muted bg-surface"
            style={{ left: `${x(previous)}%` }}
          />
        )}
        <div
          className="dot-move absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent shadow-[0_0_0_1px_var(--border)]"
          style={{ left: `${x(value)}%` }}
        />
      </div>
      <div className="flex justify-between font-mono text-[10px] tabular text-muted" aria-hidden="true">
        <span>{fmtValue(top.p25, format)}</span>
        <span>median {fmtValue(top.p50, format)}</span>
        <span>{fmtValue(top.p75, format)}</span>
      </div>
    </div>
  );
}
