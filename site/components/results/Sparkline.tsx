/** A tiny line of values over checks. Only shown with three or more points. */
export function Sparkline({ values, label, format = (v: number) => String(Math.round(v)) }: { values: number[]; label: string; format?: (v: number) => string }) {
  if (values.length < 3) return null;
  const w = 120;
  const h = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [4 + (i / (values.length - 1)) * (w - 8), h - 4 - ((v - min) / span) * (h - 8)] as const);
  const d = pts.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <div className="flex items-center gap-3">
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={`${label} over ${values.length} checks: ${values.map(format).join(", ")}`}>
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={last[0]} cy={last[1]} r="3" fill="var(--accent)" />
      </svg>
      <div className="text-xs text-muted">
        <span className="block font-medium text-text">{label}</span>
        <span className="font-mono tabular">
          {format(values[0])} &rarr; {format(values[values.length - 1])}
        </span>
      </div>
    </div>
  );
}
