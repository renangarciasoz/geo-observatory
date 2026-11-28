/**
 * One metric against the top sources: the shaded band is their middle half
 * (25th to 75th percentile), the tick their median, the dot is the page.
 * Hover or focus shows the exact numbers. Drawn with positioned HTML so the
 * dot stays round at any width. The aria-label carries the same numbers.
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
  const text = `${label}: you ${fmtValue(value, format)}${previous !== null ? `, before ${fmtValue(previous, format)}` : ""}. Top sources ${fmtValue(top.p25, format)} to ${fmtValue(top.p75, format)}, median ${fmtValue(top.p50, format)}.`;
  const dotX = x(value);

  return (
    <div className="group relative w-full py-1 outline-none" tabIndex={0} role="img" aria-label={text}>
      <div className="relative h-5 w-full">
        <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-border" style={{ left: `${x(top.p25)}%`, width: `${Math.max(x(top.p75) - x(top.p25), 0.8)}%` }} />
        <div className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted" style={{ left: `${x(top.p50)}%` }} />
        {previous !== null && (
          <div className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-muted bg-surface" style={{ left: `${x(previous)}%` }} />
        )}
        <div
          className="dot-move absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent shadow-[0_0_0_1px_var(--border)]"
          style={{ left: `${dotX}%` }}
        />
        <div
          className="pointer-events-none absolute bottom-full z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 font-mono text-[11px] tabular shadow-[var(--shadow)] group-hover:block group-focus:block"
          style={{ left: `${Math.min(Math.max(dotX, 18), 82)}%` }}
          aria-hidden="true"
        >
          <span className="text-accent">you {fmtValue(value, format)}</span>
          {previous !== null && <span className="text-muted"> · before {fmtValue(previous, format)}</span>}
          <span className="text-muted">
            {" "}
            · top {fmtValue(top.p25, format)}–{fmtValue(top.p75, format)}, median {fmtValue(top.p50, format)}
          </span>
        </div>
      </div>
      <div className="flex justify-between font-mono text-[10px] tabular text-muted" aria-hidden="true">
        <span>{fmtValue(top.p25, format)}</span>
        <span>{fmtValue(top.p75, format)}</span>
      </div>
    </div>
  );
}

/** Legend for the range bars, shown once above the list. */
export function RangeLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted" aria-label="How to read the bars">
      <li className="flex items-center gap-2">
        <span className="inline-block h-1.5 w-6 rounded-full bg-border" aria-hidden="true" /> top sources, middle half
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-3.5 w-0.5 rounded-full bg-muted" aria-hidden="true" /> their median
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-full border-2 border-surface bg-accent shadow-[0_0_0_1px_var(--border)]" aria-hidden="true" /> your page
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-full border-[1.5px] border-muted bg-surface" aria-hidden="true" /> previous check
      </li>
      <li>hover for numbers</li>
    </ul>
  );
}
