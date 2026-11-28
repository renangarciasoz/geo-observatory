"use client";

import { StatCard } from "@/components/cards";
import { BarsWithCI } from "@/components/charts/BarsWithCI";
import { BLOCKER_RULES } from "@/lib/blockers";
import type { SiteRun } from "@/lib/checkTypes";
import { FORMAT_LABELS } from "@/lib/effects";
import { pagesByBand, siteLine, STATUS_LABELS, STATUS_ORDER, statusBuckets, summarize, type PageStatus } from "@/lib/siteStore";

const CHECK_LABELS: Record<string, string> = { length: "Page length", ...FORMAT_LABELS };

const STATUS_COLOR: Record<PageStatus, string> = {
  clean: "var(--ok)",
  checks: "var(--accent)",
  warnings: "var(--muted)",
  blockers: "var(--warn)",
  unfetched: "var(--text)",
};

/**
 * The whole site in one panel: the site line, the status of every page as
 * one stacked bar, the counts, the issues by pages affected, and the pages
 * by length band. Plain HTML and CSS, no chart library. Counts only, never a
 * score (ADR 0012).
 */
export function SiteOverview({ run, running }: { run: SiteRun; running: boolean }) {
  const s = summarize(run);
  const buckets = statusBuckets(run);
  const total = run.pages.length;
  const n = (v: number) => v.toLocaleString("en-US");
  const pct = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : "0%");

  const issueRows = BLOCKER_RULES.map((r) => ({ label: r.title, value: run.pages.filter((p) => p.issues.some((i) => i.id === r.id)).length, severity: r.severity }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const unfetched = run.pages.filter((p) => !p.ok).length;
  if (unfetched) issueRows.unshift({ label: "Could not be fetched", value: unfetched, severity: "blocker" });
  const checkRows = Object.keys(CHECK_LABELS)
    .map((id) => ({ label: CHECK_LABELS[id], value: run.pages.filter((p) => p.failing.some((c) => c.id === id)).length }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const bands = pagesByBand(run);
  const topIssue = issueRows[0];

  return (
    <section aria-labelledby="overview" className="space-y-6">
      <div>
        <h3 id="overview" className="text-lg">
          Site overview
        </h3>
        <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 font-mono text-sm tabular" aria-live="polite">
          {siteLine(run)}
        </p>
      </div>

      <figure>
        <div className="flex h-5 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={STATUS_ORDER.map((k) => `${STATUS_LABELS[k]}: ${buckets[k]}`).join("; ")}>
          {STATUS_ORDER.map((k) =>
            buckets[k] > 0 ? (
              <div key={k} className="h-full border-r-2 border-surface last:border-r-0" style={{ width: `${(buckets[k] / total) * 100}%`, background: STATUS_COLOR[k] }} title={`${STATUS_LABELS[k]}: ${n(buckets[k])}`} />
            ) : null,
          )}
        </div>
        <figcaption className="mt-2">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
            {STATUS_ORDER.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLOR[k] }} aria-hidden="true" />
                <span>
                  {STATUS_LABELS[k]} <span className="font-mono tabular text-muted">{n(buckets[k])}</span>
                </span>
              </li>
            ))}
          </ul>
        </figcaption>
      </figure>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pages checked" value={n(s.checked)} unit={running ? "so far" : undefined} />
        <StatCard label="No blockers" value={n(s.checked - s.withBlockers)} unit={pct(s.checked - s.withBlockers)} source="7 rules, ADR 0014" />
        <StatCard label="Every data-backed check passes" value={n(s.passingAll)} unit={s.fetched ? `of ${n(s.fetched)} fetched` : undefined} source="length_curve.json, format_effects.json" />
        <StatCard label="Most common issue" value={topIssue ? n(topIssue.value) : "0"} unit={topIssue ? `pages: ${topIssue.label}` : "pages with an issue"} />
      </div>

      {(issueRows.length > 0 || checkRows.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <figure>
            <figcaption className="mb-2 text-sm font-medium">Blockers and warnings, pages affected</figcaption>
            {issueRows.length ? (
              <BarsWithCI rows={issueRows.map((r) => ({ label: r.label, value: r.value, note: pct(r.value), color: r.severity === "blocker" ? "var(--warn)" : "var(--muted)" }))} max={total} digits={0} />
            ) : (
              <p className="text-sm text-muted">No blocker rule fired.</p>
            )}
          </figure>
          <figure>
            <figcaption className="mb-2 text-sm font-medium">Data-backed checks failing, pages affected</figcaption>
            {checkRows.length ? (
              <BarsWithCI rows={checkRows.map((r) => ({ label: r.label, value: r.value, note: pct(r.value) }))} max={total} digits={0} />
            ) : (
              <p className="text-sm text-muted">Every fetched page passes the checks with a measured effect.</p>
            )}
          </figure>
        </div>
      )}

      {s.fetched > 0 && (
        <figure>
          <figcaption className="mb-2 text-sm font-medium">Pages by length band, and how many fail the length check</figcaption>
          <BarsWithCI rows={bands.map((b) => ({ label: `${b.band} words`, value: b.pages, note: b.failingLength ? `${n(b.failingLength)} below the next band's top-source range` : undefined }))} max={Math.max(...bands.map((b) => b.pages), 1)} digits={0} />
          <p className="mt-2 text-xs text-muted">The length check fails when a page is under the top-source range of the next band and the influence curve still rises there (length_curve.json, ADR 0012).</p>
        </figure>
      )}
    </section>
  );
}
