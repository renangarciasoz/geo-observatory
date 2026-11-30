import Link from "next/link";
import { Gauge } from "./Gauge";
import { CATEGORIES, SCORE_LABEL, type CategoryId } from "@/lib/weights";

export interface GaugeSet {
  overall: number | null;
  categories: Partial<Record<CategoryId, number | null>>;
}

/**
 * The hero of a result (ADR 0027, docs/product.md): the overall gauge and
 * the four category gauges, then the one label that says what the number is
 * not, linked to the methodology. Used by the page result and the site
 * overview alike.
 */
export function ScoreSummary({ scores, suffix, categoryNotes }: { scores: GaugeSet; suffix?: string; categoryNotes?: Partial<Record<CategoryId, string>> }) {
  return (
    <div data-score-summary>
      <div className="flex flex-wrap items-center justify-center gap-6 sm:justify-start sm:gap-8">
        <Gauge value={scores.overall} label={`Overall${suffix ? ` ${suffix}` : ""}`} size="lg" />
        <ul className="flex flex-wrap justify-center gap-4 sm:gap-5" aria-label="Categories">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <Gauge value={scores.categories[c.id] ?? null} label={c.label} note={categoryNotes?.[c.id]} />
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-xs text-muted">
        {SCORE_LABEL}{" "}
        <Link href="/methodology#score" className="underline underline-offset-2 hover:text-text">
          How it is built
        </Link>
      </p>
    </div>
  );
}
