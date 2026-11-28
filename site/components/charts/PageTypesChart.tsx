import { PageTypeSpot } from "@/components/illustrations";
import type { PageType } from "@/lib/benchmarks";

const TEXT: Record<string, string> = {
  "Long reference articles": "Most content formats, mid authority. The number one source most often (14.5% of the time).",
  "Thin pages": "No headings, few formats. Lowest influence and the lowest number one rate (7.9%).",
  "Focused, smaller sites": "Very structured, titles that match the question, low Domain Rating. Highest average influence.",
};

/** Three profile cards with a bar for average influence percentile. Server rendered, no JavaScript. */
export function PageTypesChart({ data }: { data: PageType[] }) {
  const rows = [...data].sort((a, b) => b.influence - a.influence);
  return (
    <ul className="grid gap-3">
      {rows.map((p) => (
        <li key={p.cluster} className="flex items-start gap-4 rounded-xl border border-border p-4">
          <div className="shrink-0 text-text">
            <PageTypeSpot type={p.cluster} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{p.cluster}</p>
              <p className="font-mono text-sm tabular">{Math.round(p.influence * 100)}th percentile on average</p>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-border">
              <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.round(p.influence * 100)}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              ~{Math.round(p.words).toLocaleString("en-US")} words &middot; {p.headings.toFixed(1)} headings per 1,000 words &middot; Domain Rating {Math.round(p.dr)}
            </p>
            <p className="mt-1 text-sm text-muted">{TEXT[p.cluster]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
