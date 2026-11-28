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
  /** One sentence a reader takes away; goes in the figcaption (docs/seo-geo.md). */
  takeaway: string;
  /** Plain-language description of what the chart shows, for screen readers. */
  ariaLabel: string;
  children: ReactNode;
  /** The plotted values. Always rendered as a real table under the chart, never hidden, so readers and crawlers get the numbers. */
  table?: ChartTable;
  source?: string;
  id?: string;
}

/**
 * Title, subtitle, chart, takeaway, the numbers as a table, source line.
 * Every chart on the site goes through this. The table is in the DOM and
 * visible (scrolls past eight rows); a toggle would hide it with display:none,
 * which is what the GEO plan rules out.
 */
export function ChartCard({ title, subtitle, takeaway, ariaLabel, children, table, source = SOURCE_LINE, id }: Props) {
  return (
    <Card as="section" id={id}>
      <figure>
        <div>
          <CardTitle as="h3">{title}</CardTitle>
          <CardBody className="mt-0.5">{subtitle}</CardBody>
        </div>
        <div role="img" aria-label={ariaLabel} className="mt-4">
          {children}
        </div>
        <figcaption className="mt-3 text-sm">{takeaway}</figcaption>
        {table && (
          <div className="mt-3 max-h-64 overflow-auto rounded border border-border">
            <table className="w-full text-xs">
              <caption className="px-2 py-1 text-left text-muted">The numbers behind the chart</caption>
              <thead className="text-left text-muted">
                <tr>
                  {table.columns.map((c) => (
                    <th key={c} scope="col" className="px-2 py-1 font-medium">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="font-mono tabular">
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    {r.map((cell, j) => (
                      <td key={j} className="px-2 py-1">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <CardFooter>{source}</CardFooter>
      </figure>
    </Card>
  );
}
