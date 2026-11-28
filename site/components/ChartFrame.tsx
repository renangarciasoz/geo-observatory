import type { ReactNode } from "react";
import { SOURCE_LINE } from "@/lib/findings";

interface Props {
  title: string;
  subtitle: string;
  /** Plain-language description of what the chart shows, for screen readers. */
  ariaLabel: string;
  children: ReactNode;
  /** Visually hidden table with the plotted values. */
  table?: { columns: string[]; rows: Array<Array<string | number>> };
  source?: string;
}

export function ChartFrame({ title, subtitle, ariaLabel, children, table, source = SOURCE_LINE }: Props) {
  return (
    <figure className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
      <figcaption className="mb-4">
        <p className="text-base font-semibold leading-snug tracking-tight">{title}</p>
        <p className="text-sm text-muted">{subtitle}</p>
      </figcaption>
      <div role="img" aria-label={ariaLabel}>
        {children}
      </div>
      {table && (
        <table className="sr-only">
          <caption>{title}</caption>
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-4 text-xs text-muted">{source}</p>
    </figure>
  );
}
