"use client";

import Link from "next/link";
import { Card, CardEyebrow, StatCard } from "@/components/cards";
import { BarsWithCI } from "@/components/charts/BarsWithCI";
import { RangeBar, RangeLegend } from "@/components/results/RangeBar";
import { BLOCKER_RULES } from "@/lib/blockers";
import type { SiteRun } from "@/lib/checkTypes";
import { FORMAT_LABELS } from "@/lib/effects";
import { INDUSTRY_LABELS } from "@/components/Composer";
import { dominantBand, scoreBuckets, siteLine, siteRanges, siteScore, STATUS_LABELS, STATUS_ORDER, statusBuckets, summarize, type PageStatus } from "@/lib/siteStore";

const CHECK_LABELS: Record<string, string> = { length: "Page length", ...FORMAT_LABELS };

const STATUS_COLOR: Record<PageStatus, string> = {
  clean: "var(--ok)",
  checks: "var(--accent)",
  warnings: "var(--muted)",
  blockers: "var(--warn)",
  unfetched: "var(--text)",
};

/**
 * The whole site in one panel (ADR 0023): the site score with its
 * distribution, the status of every page as one stacked bar, the counts, the
 * site's medians against the top sources of its most common length band, and
 * the issues by pages affected. Plain HTML and CSS, no chart library.
 */
export function SiteOverview({ run, running }: { run: SiteRun; running: boolean }) {
  const s = summarize(run);
  const score = siteScore(run);
  const buckets = statusBuckets(run);
  const dist = scoreBuckets(run);
  const ranges = siteRanges(run);
  const band = dominantBand(run);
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
  const topIssue = issueRows[0];

  return (
    <section aria-labelledby="overview" className="space-y-6">
      <h3 id="overview" className="text-lg">
        Site overview
      </h3>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4" padding="tight">
          <CardEyebrow>Site score</CardEyebrow>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="display text-6xl font-semibold tabular leading-none">{score === null ? "–" : score}</span>
            <span className="text-sm text-muted">of 100{running ? ", so far" : ""}</span>
          </p>
          <p className="mt-2 text-xs text-muted">
            Mean of the page scores; a page that could not be fetched counts as 0. How much of what the top sources measurably do, these pages do. Not a chance of being cited.{" "}
            <Link href="/methodology#score" className="underline underline-offset-2 hover:text-text">
              How it is built
            </Link>
          </p>
        </Card>
        <figure className="lg:col-span-8">
          <figcaption className="mb-2 text-sm font-medium">Pages by score</figcaption>
          <BarsWithCI rows={dist.map((d) => ({ label: d.bucket, value: d.pages, note: pct(d.pages) }))} max={Math.max(...dist.map((d) => d.pages), 1)} digits={0} />
        </figure>
      </div>

      <figure>
        <figcaption className="mb-2 text-sm font-medium">Every page by status</figcaption>
        <div className="flex h-5 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={STATUS_ORDER.map((k) => `${STATUS_LABELS[k]}: ${buckets[k]}`).join("; ")}>
          {STATUS_ORDER.map((k) =>
            buckets[k] > 0 ? (
              <div key={k} className="h-full border-r-2 border-surface last:border-r-0" style={{ width: `${(buckets[k] / total) * 100}%`, background: STATUS_COLOR[k] }} title={`${STATUS_LABELS[k]}: ${n(buckets[k])}`} />
            ) : null,
          )}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
          {STATUS_ORDER.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLOR[k] }} aria-hidden="true" />
              <span>
                {STATUS_LABELS[k]} <span className="font-mono tabular text-muted">{n(buckets[k])}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 font-mono text-xs tabular text-muted" aria-live="polite">
          {siteLine(run)}
        </p>
      </figure>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pages checked" value={n(s.checked)} unit={running ? "so far" : undefined} />
        <StatCard label="No blockers" value={n(s.checked - s.withBlockers)} unit={pct(s.checked - s.withBlockers)} source="7 rules, ADR 0014" />
        <StatCard label="Every data-backed check passes" value={n(s.passingAll)} unit={s.fetched ? `of ${n(s.fetched)} fetched` : undefined} source="length_curve.json, format_effects.json" />
        <StatCard label="Most common issue" value={topIssue ? n(topIssue.value) : "0"} unit={topIssue ? `pages: ${topIssue.label}` : "pages with an issue"} />
      </div>

      {ranges.length > 0 && band && (
        <figure>
          <figcaption className="mb-1 text-sm font-medium">Your pages against the top sources</figcaption>
          <p className="mb-3 text-xs text-muted">
            The median of your fetched pages, next to the middle half of the number one sources at {band} words{run.industry !== "all" ? `, ${(INDUSTRY_LABELS[run.industry] ?? run.industry).toLowerCase()}` : ""} (your most common
            length band). Only words and the formats have a measured effect; the rest is context.
          </p>
          <RangeLegend />
          <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {ranges.map((r) => (
              <li key={r.key} className="grid grid-cols-[150px_1fr] items-center gap-3 text-sm">
                <span>{r.label}</span>
                <RangeBar value={r.value} top={r.top} format={r.format} label={r.label} />
              </li>
            ))}
          </ul>
        </figure>
      )}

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
    </section>
  );
}
