import type { ReactNode } from "react";
import { SOURCE_LINE } from "@/lib/findings";
import { Card, CardBody, CardFooter, CardTitle } from "./Card";

export interface ChartTable {
  columns: string[];
  rows: (string | number)[][];
}

interface Props {
  /** States the finding, not the chart type. */
  title: string;
  subtitle: string;
  /** Plain-language description of what the chart shows, for screen readers. */
  ariaLabel: string;
  children: ReactNode;
  /** The plotted values; shown on demand under the chart and always available to screen readers. */
  table?: ChartTable;
  source?: string;
  id?: string;
}

/** Title, subtitle, chart, source line, and a table toggle. Every chart on the site goes through this. */
export function ChartCard({ title, subtitle, ariaLabel, children, table, source = SOURCE_LINE, id }: Props) {
  return (
    <Card as="section" id={id}>
      <figure>
        <figcaption>
          <CardTitle as="h3">{title}</CardTitle>
          <CardBody className="mt-0.5">{subtitle}</CardBody>
        </figcaption>
        <div role="img" aria-label={ariaLabel} className="mt-4">
          {children}
        </div>
        {table && (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs text-muted hover:text-text">Show the numbers</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <caption className="sr-only">{title}</caption>
                <thead className="text-left text-muted">
                  <tr>
                    {table.columns.map((c) => (
                      <th key={c} scope="col" className="py-1 pr-3 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono tabular">
                  {table.rows.map((r, i) => (
                    <tr key={i} className="border-t border-border">
                      {r.map((cell, j) => (
                        <td key={j} className="py-1 pr-3">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <CardFooter>{source}</CardFooter>
      </figure>
    </Card>
  );
}
