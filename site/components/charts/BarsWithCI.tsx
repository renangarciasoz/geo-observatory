/**
 * Horizontal bars with a 95% CI whisker, server rendered. One hue by default;
 * pass a colour per row for platforms. Values are also written as text.
 */
export interface BarRow {
  label: string;
  value: number;
  lo?: number | null;
  hi?: number | null;
  color?: string;
  /** Optional small text after the value, e.g. "n = 512". */
  note?: string;
}

export function BarsWithCI({ rows, max, unit = "", digits = 1, zero = false }: { rows: BarRow[]; max?: number; unit?: string; digits?: number; zero?: boolean }) {
  const top = max ?? Math.max(...rows.map((r) => Math.max(r.value, r.hi ?? r.value))) * 1.1;
  const min = zero ? Math.min(0, ...rows.map((r) => Math.min(r.value, r.lo ?? r.value))) : 0;
  const span = top - min || 1;
  const x = (v: number) => ((v - min) / span) * 100;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)] gap-1 sm:grid-cols-[180px_1fr] sm:items-center sm:gap-3">
          <span className="truncate text-sm">
            {r.color && <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: r.color }} aria-hidden="true" />}
            {r.label}
          </span>
          <div className="flex items-center gap-2">
            <div className="relative h-5 flex-1 rounded bg-surface-2">
              {zero && <div className="absolute top-0 h-full w-px bg-muted" style={{ left: `${x(0)}%` }} />}
              <div
                className="absolute top-1 h-3 rounded-sm"
                style={{ left: `${Math.min(x(0), x(r.value))}%`, width: `${Math.abs(x(r.value) - x(0))}%`, background: r.color ?? "var(--accent)" }}
              />
              {typeof r.lo === "number" && typeof r.hi === "number" && (
                <div className="absolute top-1/2 h-px -translate-y-1/2 bg-text" style={{ left: `${x(r.lo)}%`, width: `${Math.max(x(r.hi) - x(r.lo), 0.3)}%` }} aria-hidden="true">
                  <span className="absolute -top-1 left-0 h-2 w-px bg-text" />
                  <span className="absolute -top-1 right-0 h-2 w-px bg-text" />
                </div>
              )}
            </div>
            <span className="w-24 shrink-0 font-mono text-xs tabular">
              {r.value.toFixed(digits)}
              {unit}
              {r.note && <span className="block text-muted">{r.note}</span>}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
