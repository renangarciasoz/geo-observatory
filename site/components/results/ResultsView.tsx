"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Composer, INDUSTRY_LABELS } from "@/components/Composer";
import { PageTypeSpot } from "@/components/illustrations";
import { Callout, Card, Tag } from "@/components/ui";
import { actionStatus, buildActions, type ActionPoint, type ActionStatus } from "@/lib/actions";
import type { CheckResult } from "@/lib/checkTypes";
import type { MetricComparison } from "@/lib/compare";
import { clearHistory, loadHistory, saveSnapshot, snapshotFrom, type Snapshot, type SnapshotMetricKey } from "@/lib/history";
import { NOT_MEASURED, UNPROVEN } from "@/lib/unproven";
import { displayUrl } from "./CheckClient";
import { fmtValue, RangeBar } from "./RangeBar";
import { Sparkline } from "./Sparkline";

const STATUS_TEXT: Record<ActionStatus, string> = { done: "Done", improved: "Improved, not yet in range", no_change: "No change" };
const WHERE_TEXT = { below: "below the middle half", within: "inside the middle half", above: "above the middle half" } as const;

function fmtPoints(v: number): string {
  return `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
}

function evidenceLine(a: ActionPoint): string {
  const e = a.effect;
  const ci = e.ciLow !== null && e.ciHigh !== null ? `, 95% CI ${fmtPoints(e.ciLow)} to ${fmtPoints(e.ciHigh)}` : ", band medians, no CI";
  return `Effect ${fmtPoints(e.estimate)} percentile points${ci}. n = ${e.n.toLocaleString("en-US")} pages. Target from ${a.n.toLocaleString("en-US")} top sources in this group.`;
}

export function ResultsView({ result, started, onRecheck }: { result: CheckResult; started: boolean; onRecheck: () => void }) {
  const { input, fetch: f, warnings, features, derived, signals, comparison, cannotMeasure, mode } = result;
  const bandLabel = `${comparison.group.length_band} words`;
  const industryLabel = INDUSTRY_LABELS[comparison.group.industry] ?? comparison.group.industry;
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [cleared, setCleared] = useState(false);
  const [recorded, setRecorded] = useState(true);

  // Record this check and load the ones before it. Browser only (ADR 0013).
  // A reload or a shared link is not a new check: it reuses the last snapshot
  // instead of adding one, unless there is no history yet for this URL.
  useEffect(() => {
    if (mode !== "url") return;
    const existing = loadHistory(input.url);
    const record = started || existing.length === 0;
    setHistory(record ? saveSnapshot(snapshotFrom(result)) : existing);
    setRecorded(record);
    setCleared(false);
  }, [result, mode, started, input.url]);

  const previous = history.length >= 2 ? history[history.length - 2] : null;
  const previousActions = useMemo(
    () => (previous ? buildActions({ word_count: previous.metrics.word_count ?? 0, formats: previous.formats }, comparison.profile) : []),
    [previous, comparison.profile],
  );
  const now = { word_count: features.word_count, formats: { numbers: features.has_numbers, definition: features.has_definition, howto: features.has_howto, comparison: features.has_comparison, qa_format: features.has_qa_format } };
  const statusOf = (a: ActionPoint): ActionStatus | null => {
    const before = previousActions.find((p) => p.id === a.id);
    if (!before) return null;
    return actionStatus(before, now, comparison.actions);
  };
  const doneActions = previousActions.filter((p) => !comparison.actions.some((a) => a.id === p.id));

  const onClear = () => {
    clearHistory(input.url);
    setHistory([]);
    setCleared(true);
  };

  return (
    <div className="mx-auto max-w-[760px]" data-results>
      <Link href="/" className="text-sm text-muted hover:text-text">
        &larr; Check another page
      </Link>

      <header className="rise mt-4">
        <h1 className="break-all text-2xl leading-tight sm:text-3xl">{mode === "draft" ? f.title || "Your draft" : displayUrl(input.finalUrl)}</h1>
        <p className="mt-2 text-sm text-muted">
          {mode === "url" && (f.title ? <span className="text-text">{f.title}</span> : "No title found")}
          {mode === "url" && <> &middot; fetched in {(f.elapsedMs / 1000).toFixed(1)} s{f.fresh ? ", fresh copy requested" : ""}</>}
          {mode === "draft" && `${(f.bytes / 1024).toFixed(0)} KB pasted, nothing stored`}
        </p>
        <p className="mt-1 text-sm text-muted">
          {input.question ? (
            <>
              Question: <span className="text-text">&ldquo;{input.question}&rdquo;</span> &middot;{" "}
            </>
          ) : null}
          Industry: {INDUSTRY_LABELS[input.industry] ?? input.industry}
        </p>
        {mode === "url" && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRecheck}
              className="inline-flex items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90"
            >
              Re-check this page
            </button>
            {history.length > 0 && (
              <button type="button" onClick={onClear} className="inline-flex items-center rounded-full border border-border px-4 py-1.5 text-sm text-muted hover:text-text">
                Clear history ({history.length})
              </button>
            )}
            <span className="text-xs text-muted">Re-check asks for a fresh copy. A CDN may still serve the old page for a few minutes.</span>
          </div>
        )}
        {cleared && <p className="mt-2 text-xs text-muted">History cleared from this browser.</p>}
        {!recorded && mode === "url" && (
          <p className="mt-2 text-xs text-muted">Reloaded page: not counted as a new check. Use Re-check to record one.</p>
        )}
      </header>

      {warnings.length > 0 && (
        <div className="rise rise-1 mt-6 space-y-2">
          {warnings.map((w) => (
            <Callout key={w.code} tone="warn">
              {w.message}
            </Callout>
          ))}
        </div>
      )}

      <Card className="rise rise-1 mt-8 flex items-start gap-4">
        <div className="shrink-0 text-text">
          <PageTypeSpot type={comparison.pageType.name} />
        </div>
        <div>
          <p className="text-xs text-muted">Closest page type</p>
          <p className="mt-1 text-lg font-semibold tracking-tight">{comparison.pageType.name}</p>
          <p className="mt-1 text-sm text-muted">{comparison.pageType.description}</p>
          <p className="mt-2 text-sm">
            <Link href="/page-types" className="text-accent underline underline-offset-2">
              The three page types &rarr;
            </Link>
          </p>
        </div>
      </Card>

      <section className="rise rise-2 mt-10" aria-labelledby="actions-title">
        <h2 id="actions-title" className="text-xl">
          What to change
        </h2>
        <p className="mt-1 text-sm text-muted">
          Only things that are outside the top-source range for your length band ({bandLabel}, {industryLabel.toLowerCase()}) and have a measured effect in the data. Sorted by effect size.
        </p>
        {comparison.actions.length === 0 ? (
          <Callout title="Nothing to change on the measured metrics">
            Your page is inside the top-source range on every metric that has a measured effect. The comparison below shows the rest.
          </Callout>
        ) : (
          <ol className="mt-4 space-y-3">
            {comparison.actions.map((a, i) => {
              const status = statusOf(a);
              return (
                <li key={a.id}>
                  <Card className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">{i + 1}</span>
                      <p className="font-semibold">{a.title}</p>
                      <Tag>{fmtPoints(a.effect.estimate)} points</Tag>
                      {status && <Tag>{STATUS_TEXT[status]}</Tag>}
                    </div>
                    <p className="text-sm">{a.change}</p>
                    <p className="text-sm text-muted">
                      <span className="font-mono tabular text-text">{a.current.label}</span> &rarr; {a.target.label}
                    </p>
                    <p className="text-xs text-muted">
                      {evidenceLine(a)}{" "}
                      <Link href={a.effect.findingHref} className="text-accent underline underline-offset-2">
                        {a.effect.findingLabel} finding &rarr;
                      </Link>
                    </p>
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
        {doneActions.length > 0 && (
          <div className="mt-3 rounded-[var(--radius-card)] border border-border bg-surface-2 px-5 py-3 text-sm">
            <span className="font-medium">Done since the last check:</span> {doneActions.map((a) => a.title.toLowerCase()).join(", ")}.
          </div>
        )}
      </section>

      {previous && (
        <section className="rise rise-2 mt-10" aria-labelledby="change-title">
          <h2 id="change-title" className="text-xl">
            Since your last check
          </h2>
          <p className="mt-1 text-sm text-muted">
            Previous check {new Date(previous.checkedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. This shows that the page&apos;s features moved toward what top sources look like. It does not show the page will be cited more.
          </p>
          <BeforeAfter previous={previous} metrics={comparison.metrics} />
          {history.length >= 3 && (
            <div className="mt-4 flex flex-wrap gap-6">
              <Sparkline values={history.map((h) => h.metrics.word_count ?? 0)} label="Words" format={(v) => Math.round(v).toLocaleString("en-US")} />
              <Sparkline values={history.map((h) => h.metrics.n_formats ?? 0)} label="Formats found" format={(v) => `${Math.round(v)} of 5`} />
            </div>
          )}
        </section>
      )}

      <section className="rise rise-3 mt-10" aria-labelledby="metrics-title">
        <h2 id="metrics-title" className="text-xl">
          How your page compares
        </h2>
        <p className="mt-1 text-sm text-muted">
          Top sources are pages that were the number one source of their answer: {comparison.group.n_top.toLocaleString("en-US")} of them in this group, next to{" "}
          {comparison.group.n_rest.toLocaleString("en-US")} other cited pages. The band is their middle half. Metrics without a measured effect are shown for context only.
        </p>
        <ul className="mt-4 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
          {comparison.metrics.map((m) => (
            <li key={m.key} className="grid gap-2 px-4 py-3 sm:grid-cols-[180px_1fr] sm:items-center">
              <div>
                <p className="text-sm font-medium">{m.label}</p>
                <p className="text-xs text-muted">
                  <span className="font-mono tabular text-text">{fmtValue(m.value, m.format)}</span> &middot; {WHERE_TEXT[m.where]}
                  {m.measured ? "" : " · no measured effect"}
                </p>
              </div>
              <RangeBar value={m.value} top={m.top} format={m.format} label={m.label} previous={previous ? previous.metrics[m.key as SnapshotMetricKey] ?? null : null} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rise rise-3 mt-10" aria-labelledby="formats-title">
        <h2 id="formats-title" className="text-xl">
          Content formats
        </h2>
        <p className="mt-1 text-sm text-muted">Found with the same text patterns the dataset used. The percentage is the share of top sources in this group that have it.</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {comparison.formats.map((x) => (
            <li
              key={x.key}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${x.present ? "border-accent/40 bg-accent-soft" : "border-border bg-surface"}`}
            >
              <span aria-hidden="true">{x.present ? "✓" : "–"}</span>
              <span className="sr-only">{x.present ? "Present:" : "Not found:"}</span>
              <span className="font-medium">{x.label}</span>
              <span className="font-mono text-xs tabular text-muted">{Math.round(x.topRate * 100)}%</span>
            </li>
          ))}
        </ul>
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {comparison.formats
            .filter((x) => x.effect.direction !== "positive")
            .map((x) => (
              <li key={x.key}>
                <span className="font-medium text-text">{x.label}:</span> {x.effect.summary}
              </li>
            ))}
        </ul>
      </section>

      <section className="rise rise-3 mt-10" aria-labelledby="unproven-title">
        <div className="rounded-[var(--radius-card)] border-2 border-dashed border-border p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="unproven-title" className="text-xl">
              Might help, not proven
            </h2>
            <Tag>Not proven by this data</Tag>
          </div>
          <p className="mt-1 text-sm text-muted">Common advice our dataset did not measure. Shown for completeness, with no target and no priority.</p>
          <ul className="mt-4 divide-y divide-border">
            {UNPROVEN.map((item) => {
              const detected = item.signal ? signals[item.signal] : null;
              return (
                <li key={item.id} className="py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">{item.title}</p>
                    <span className="font-mono text-xs text-muted">
                      {detected === null ? "not checked" : detected ? item.detectedLabel?.yes : item.detectedLabel?.no}
                    </span>
                  </div>
                  <p className="text-sm text-muted">{item.why}</p>
                  <p className="text-xs text-muted">{NOT_MEASURED}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="limits-title">
        <h2 id="limits-title" className="text-xl">
          What we can&apos;t measure
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
          {cannotMeasure.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          This compares page features. It is not a ranking score and does not predict whether your page will be cited. Only cited pages are in the data, so it says what influential pages look like, not what gets a page picked.
        </p>
      </section>

      <details className="mt-10 rounded-[var(--radius-card)] border border-border bg-surface px-5 py-4">
        <summary className="cursor-pointer text-sm font-medium">All measured values</summary>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
          {Object.entries(features).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b border-border py-1">
              <dt className="text-muted">{k}</dt>
              <dd className="font-mono tabular">{typeof v === "boolean" ? (v ? "yes" : "no") : String(v)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-2 border-b border-border py-1">
            <dt className="text-muted">headings_per_1k</dt>
            <dd className="font-mono tabular">{derived.headings_per_1k === null ? "n/a" : derived.headings_per_1k.toFixed(2)}</dd>
          </div>
        </dl>
      </details>

      <div className="mt-12">
        <h2 className="text-lg">Check another page</h2>
        <div className="mt-3">
          <Composer initialQuestion={input.question} initialIndustry={input.industry} expanded={Boolean(input.question)} allowDraft />
        </div>
      </div>
    </div>
  );
}

function BeforeAfter({ previous, metrics }: { previous: Snapshot; metrics: MetricComparison[] }) {
  const rows = metrics
    .map((m) => {
      const before = previous.metrics[m.key as SnapshotMetricKey];
      if (before === undefined) return null;
      const inBefore = before >= m.top.p25 && before <= m.top.p75;
      const inAfter = m.value >= m.top.p25 && m.value <= m.top.p75;
      const move = inBefore === inAfter ? "" : inAfter ? "moved into range" : "moved out of range";
      return { key: m.key, label: m.label, before, after: m.value, delta: m.value - before, format: m.format, move };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  return (
    <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
      <table className="w-full min-w-[480px] text-sm">
        <thead className="text-left text-xs text-muted">
          <tr className="border-b border-border">
            <th scope="col" className="px-4 py-2 font-medium">
              Metric
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Before
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Now
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Change
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Range
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border last:border-0">
              <th scope="row" className="px-4 py-2 text-left font-normal">
                {r.label}
              </th>
              <td className="px-4 py-2 font-mono tabular text-muted">{fmtValue(r.before, r.format)}</td>
              <td className="px-4 py-2 font-mono tabular">{fmtValue(r.after, r.format)}</td>
              <td className="px-4 py-2 font-mono tabular">{r.delta === 0 ? "0" : `${r.delta > 0 ? "+" : ""}${fmtValue(r.delta, r.format)}`}</td>
              <td className="px-4 py-2 text-xs text-muted">{r.move || "same"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
