"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ActionCard, Callout, Card, CardBody, CardEyebrow, CardTitle, IssueCard } from "@/components/cards";
import { Composer, INDUSTRY_LABELS } from "@/components/Composer";
import { PageTypeSpot } from "@/components/illustrations";
import { Grid } from "@/components/layout/Container";
import { actionStatus, buildActions, type ActionPoint, type ActionStatus } from "@/lib/actions";
import { computeAudits, topFixes } from "@/lib/audits";
import type { CheckResult } from "@/lib/checkTypes";
import type { MetricComparison } from "@/lib/compare";
import { clearHistory, loadHistory, saveSnapshot, snapshotFrom, type Snapshot, type SnapshotMetricKey } from "@/lib/history";
import { NOT_MEASURED, UNPROVEN } from "@/lib/unproven";
import { displayUrl } from "./CheckClient";
import { fmtValue, RangeBar, RangeLegend } from "./RangeBar";
import { pageKind } from "@/lib/pageKinds";
import { AgentsTab } from "./AgentsTab";
import { AuditRow, CategoryAudits, EvidenceBadge } from "./AuditList";
import { PeopleTab } from "./PeopleTab";
import { ScoreSummary } from "./ScoreSummary";
import { SiteTeaser } from "./SiteTeaser";
import { Sparkline } from "./Sparkline";

export type ResultsTab = "geo" | "people" | "agents";
const TABS: { id: ResultsTab; label: string }[] = [
  { id: "geo", label: "AI answers" },
  { id: "people", label: "People" },
  { id: "agents", label: "Agents" },
];

export const REPORT_KEY = "geo-observatory:report";

const WHERE_TEXT = { below: "below the middle half", within: "inside the middle half", above: "above the middle half" } as const;

/**
 * Results page (ADR 0027, docs/product.md): the gauges first, the top fixes,
 * then every category's audits with the failing ones first, and the details
 * (comparisons, the tree, what is not checked) in tabs below. From 1024 px
 * the summary sits in a sticky left column.
 */
export function ResultsView({ result, started, onRecheck }: { result: CheckResult; started: boolean; onRecheck: () => void }) {
  const router = useRouter();
  const { input, fetch: f, warnings, features, derived, signals, comparison, cannotMeasure, mode, issues, checklist } = result;
  const bandLabel = `${comparison.group.length_band} words`;
  const kind = mode === "url" ? pageKind(input.finalUrl || input.url) : null;
  const utility = kind?.kind === "utility" ? kind : null;
  const industryLabel = INDUSTRY_LABELS[comparison.group.industry] ?? comparison.group.industry;
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [cleared, setCleared] = useState(false);
  const [recorded, setRecorded] = useState(true);
  const [tab, setTab] = useState<ResultsTab>("geo");
  const a11y = result.a11y ?? null;
  // Results saved before ADR 0027 carry no overall: recompute it from what they do carry.
  const overall = useMemo(
    () =>
      result.overall ??
      computeAudits({
        wordCount: features.word_count,
        formats: { definition: features.has_definition, comparison: features.has_comparison },
        issues,
        a11y,
        kind: utility ? "utility" : "content",
      }),
    [result.overall, features, issues, a11y, utility],
  );
  const fixes = topFixes(overall, 3);
  const scores = { overall: overall.value, categories: Object.fromEntries(overall.categories.map((c) => [c.id, c.score])) };

  useEffect(() => {
    if (typeof window === "undefined" || !a11y) return;
    if (window.location.hash === "#people") setTab("people");
    if (window.location.hash === "#agents") setTab("agents");
  }, [a11y]);
  const pickTab = (t: ResultsTab) => {
    setTab(t);
    if (typeof window !== "undefined") window.history.replaceState(null, "", t === "geo" ? window.location.pathname + window.location.search : `#${t}`);
  };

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
  const now = {
    word_count: features.word_count,
    formats: { numbers: features.has_numbers, definition: features.has_definition, howto: features.has_howto, comparison: features.has_comparison, qa_format: features.has_qa_format },
  };
  const statusOf = (a: ActionPoint): ActionStatus | null => {
    const before = previousActions.find((p) => p.id === a.id);
    if (!before) return null;
    return actionStatus(before, now, comparison.actions);
  };
  const doneActions = previousActions.filter((p) => !comparison.actions.some((a) => a.id === p.id));
  const foundIssues = issues.filter((i) => i.found);
  const previousBlockers = previous?.blockers ?? null;
  const fixedBlockers = previousBlockers ? previousBlockers.filter((id) => !foundIssues.some((i) => i.id === id)) : [];
  const newBlockers = previousBlockers ? foundIssues.filter((i) => !previousBlockers.includes(i.id)).map((i) => i.id) : [];

  const onClear = () => {
    clearHistory(input.url);
    setHistory([]);
    setCleared(true);
  };

  const exportPdf = () => {
    try {
      sessionStorage.setItem(REPORT_KEY, JSON.stringify(result));
    } catch {
      return;
    }
    router.push("/check/report");
  };

  return (
    <div data-results>
      <Link href="/" className="text-sm text-muted hover:text-text">
        &larr; Check another page
      </Link>

      <Grid className="mt-4">
        <aside className="lg:col-span-4">
          <div className="rise lg:sticky lg:top-6">
            <h1 className="break-all text-2xl leading-tight sm:text-3xl">{mode === "draft" ? f.title || "Your draft" : displayUrl(input.finalUrl)}</h1>
            <p className="mt-2 text-sm text-muted">
              {mode === "url" && (f.title ? <span className="text-text">{f.title}</span> : "No title found")}
              {mode === "url" && <> &middot; fetched in {(f.elapsedMs / 1000).toFixed(1)} s{f.fresh ? ", fresh copy" : ""}</>}
              {mode === "draft" && `${(f.bytes / 1024).toFixed(0)} KB pasted, nothing stored`}
              {input.question ? (
                <>
                  {" "}
                  &middot; &ldquo;{input.question}&rdquo;
                </>
              ) : null}{" "}
              &middot; {INDUSTRY_LABELS[input.industry] ?? input.industry}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {mode === "url" && (
                <button type="button" onClick={onRecheck} title="Fetches a fresh copy. A CDN may still serve the old page for a few minutes." className="inline-flex items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
                  Re-check
                </button>
              )}
              <button type="button" onClick={exportPdf} data-export-pdf className="inline-flex items-center rounded-full border border-border px-4 py-1.5 text-sm hover:border-accent hover:text-accent">
                Download PDF
              </button>
              {mode === "url" && history.length > 0 && !cleared && (
                <button type="button" onClick={onClear} title="Removes this URL's checks from this browser" className="inline-flex items-center rounded-full border border-border px-4 py-1.5 text-sm text-muted hover:text-text">
                  Clear history ({history.length}
                  {!recorded ? ", reload not counted" : ""})
                </button>
              )}
            </div>

            <Card className="mt-6 flex-row items-start gap-4" padding="tight">
              <div className="shrink-0 text-text">
                <PageTypeSpot type={comparison.pageType.name} className="h-12 w-auto" />
              </div>
              <div>
                <CardEyebrow>Closest page type</CardEyebrow>
                <CardTitle as="p">{comparison.pageType.name}</CardTitle>
                <CardBody>{comparison.pageType.description}</CardBody>
                <Link href="/posts/page-types" className="mt-2 inline-block text-sm text-accent underline underline-offset-2">
                  Why?
                </Link>
              </div>
            </Card>

            {mode === "url" && (
              <div className="mt-4">
                <SiteTeaser url={input.finalUrl || input.url} industry={input.industry} />
              </div>
            )}
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-8">
          <div className="rise rise-1">
            <ScoreSummary scores={scores} />
          </div>

          {(warnings.length > 0 || utility) && (
            <div className="rise rise-1 mt-6 space-y-2">
              {utility && (
                <Callout variant="neutral" title="A utility page">
                  {utility.reason}. AI answers rarely cite privacy, contact or index pages for their substance, so that category does not apply and the overall uses the other three.
                </Callout>
              )}
              {warnings.map((w) => (
                <Callout key={w.code} variant="warn">
                  {w.message}
                </Callout>
              ))}
            </div>
          )}

          <section className="rise rise-2 mt-8" aria-labelledby="fixes-title">
            <h2 id="fixes-title" className="scroll-mt-24 text-xl">
              What to fix first
            </h2>
            {fixes.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{overall.perfect ? "Every scored audit passes." : "No failing audit; the audits that need a person are listed under their category."}</p>
            ) : (
              <ol className="mt-3 rounded-[var(--card-radius)] border border-border bg-surface">
                {fixes.map((a) => (
                  <li key={`${a.category}-${a.id}`} className="border-b border-border last:border-0">
                    <AuditRow a={a} />
                    <p className="px-3 pb-2 text-xs text-muted">
                      {a.categoryLabel} &middot; about {a.overallLost.toFixed(a.overallLost < 1 ? 1 : 0)} overall points
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rise rise-2 mt-8 space-y-4" aria-labelledby="audits-title">
            <h2 id="audits-title" className="scroll-mt-24 text-xl">
              Every audit
            </h2>
            <p className="text-sm text-muted">
              Each audit shows its badge <EvidenceBadge evidence="measured" /> <EvidenceBadge evidence="standard" /> <EvidenceBadge evidence="not_proven" /> and the points it costs. Failing first; open a row for the evidence, the fix and the
              source.
            </p>
            {overall.categories.map((c) => (
              <CategoryAudits key={c.id} category={c} id={`audits-${c.id}`} />
            ))}
          </section>

          <section className="rise rise-3 mt-10" aria-labelledby="details-title">
            <h2 id="details-title" className="scroll-mt-24 text-xl">
              Details
            </h2>
            {a11y && (
              <div role="tablist" aria-label="Detail sections" className="mt-3 mb-6 flex w-fit gap-1 rounded-full border border-border bg-surface-2 p-1">
                {TABS.map((t) => (
                  <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} onClick={() => pickTab(t.id)} className={`rounded-full px-4 py-1.5 text-sm transition-colors ${tab === t.id ? "bg-surface shadow-[var(--shadow)]" : "text-muted hover:text-text"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            {a11y && tab === "people" && (
              <div role="tabpanel" id="panel-people" aria-labelledby="tab-people" className="rise">
                <PeopleTab report={a11y} />
              </div>
            )}

            {a11y && tab === "agents" && (
              <div role="tabpanel" id="panel-agents" aria-labelledby="tab-agents" className="rise">
                <AgentsTab report={a11y} />
              </div>
            )}

            <div role={a11y ? "tabpanel" : undefined} id="panel-geo" aria-labelledby={a11y ? "tab-geo" : undefined} hidden={tab !== "geo"} className="space-y-10">
              {foundIssues.length > 0 && (
                <section aria-labelledby="blockers-title">
                  <h3 id="blockers-title" className="scroll-mt-24 text-lg">
                    Blockers{" "}
                    <span className="font-mono text-sm font-normal text-muted">
                      {checklist.blockers.found} of {checklist.blockers.total}
                    </span>
                  </h3>
                  <ul className="mt-3 space-y-3">
                    {foundIssues.map((i) => (
                      <li key={i.id}>
                        <IssueCard issue={i} status={previousBlockers && !previousBlockers.includes(i.id) ? "new" : null} />
                      </li>
                    ))}
                  </ul>
                  {fixedBlockers.length > 0 && (
                    <div className="mt-3">
                      <Callout variant="neutral">
                        <span className="font-medium text-text">Fixed since the last check:</span> {fixedBlockers.map((id) => issues.find((i) => i.id === id)?.title.toLowerCase() ?? id).join(", ")}.
                      </Callout>
                    </div>
                  )}
                </section>
              )}

              <section aria-labelledby="actions-title">
                <h3 id="actions-title" className="scroll-mt-24 text-lg">
                  What to change, with the measured effect
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Targets for {bandLabel}, {industryLabel.toLowerCase()}.
                </p>
                {comparison.actions.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">Nothing outside the top-source range with a measured effect.</p>
                ) : (
                  <ol className="mt-3 space-y-3">
                    {comparison.actions.map((a, i) => (
                      <ActionCard key={a.id} action={a} index={i} status={statusOf(a)} />
                    ))}
                  </ol>
                )}
                {doneActions.length > 0 && (
                  <div className="mt-3">
                    <Callout variant="neutral">
                      <span className="font-medium text-text">Fixed since the last check:</span> {doneActions.map((a) => a.title.toLowerCase()).join(", ")}.
                    </Callout>
                  </div>
                )}
              </section>

              {previous && (
                <section aria-labelledby="change-title">
                  <h3 id="change-title" className="scroll-mt-24 text-lg">
                    Since your last check
                  </h3>
                  <p className="mt-1 text-sm text-muted">Previous check {new Date(previous.checkedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Movement toward what top sources look like, not a citation.</p>
                  {previousBlockers && (
                    <p className="mt-2 text-sm">
                      Blockers: {fixedBlockers.length ? `${fixedBlockers.length} fixed` : "none fixed"}
                      {newBlockers.length ? `, ${newBlockers.length} new` : ""}. {foundIssues.length} found now, {previousBlockers.length} before.
                    </p>
                  )}
                  <BeforeAfter previous={previous} metrics={comparison.metrics} />
                  {history.length >= 3 && (
                    <div className="mt-4 flex flex-wrap gap-6">
                      <Sparkline values={history.map((h) => h.metrics.word_count ?? 0)} label="Words" format={(v) => Math.round(v).toLocaleString("en-US")} />
                      <Sparkline values={history.map((h) => h.metrics.n_formats ?? 0)} label="Formats found" format={(v) => `${Math.round(v)} of 5`} />
                      <Sparkline values={history.map((h) => (h.blockers ?? []).length)} label="Blockers found" format={(v) => `${Math.round(v)}`} />
                    </div>
                  )}
                </section>
              )}

              <section aria-labelledby="metrics-title">
                <h3 id="metrics-title" className="scroll-mt-24 text-lg">
                  How your page compares
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Against the {comparison.group.n_top.toLocaleString("en-US")} top sources of {bandLabel}, {industryLabel.toLowerCase()}. Context only for metrics without a measured effect.
                </p>
                <div className="mt-3">
                  <RangeLegend />
                </div>
                <ul className="mt-3 divide-y divide-border rounded-[var(--card-radius)] border border-border bg-surface">
                  {comparison.metrics.map((m) => (
                    <li key={m.key} className="grid gap-2 px-4 py-3 sm:grid-cols-[180px_1fr] sm:items-center">
                      <div>
                        <p className="text-sm font-medium">
                          {m.label}
                          {m.measured ? "" : <span className="ml-1.5 font-normal text-muted">(context)</span>}
                        </p>
                        <p className="text-xs text-muted">
                          <span className="font-mono tabular text-text">{fmtValue(m.value, m.format)}</span> &middot; {WHERE_TEXT[m.where]}
                        </p>
                      </div>
                      <RangeBar value={m.value} top={m.top} format={m.format} label={m.label} previous={previous ? (previous.metrics[m.key as SnapshotMetricKey] ?? null) : null} />
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="formats-title">
                <h3 id="formats-title" className="scroll-mt-24 text-lg">
                  Content formats
                </h3>
                <p className="mt-1 text-sm text-muted">The share of top sources with each one.</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {comparison.formats.map((x) => (
                    <li key={x.key} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${x.present ? "border-accent/40 bg-accent-soft" : "border-border bg-surface"}`}>
                      <span aria-hidden="true">{x.present ? "✓" : "–"}</span>
                      <span className="sr-only">{x.present ? "Present:" : "Not found:"}</span>
                      <span className="font-medium">{x.label}</span>
                      <span className="font-mono text-xs tabular text-muted">{Math.round(x.topRate * 100)}%</span>
                    </li>
                  ))}
                </ul>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-muted hover:text-text">Why only two formats count</summary>
                  <ul className="mt-2 space-y-1 text-xs text-muted">
                    {comparison.formats
                      .filter((x) => x.effect.direction !== "positive")
                      .map((x) => (
                        <li key={x.key}>
                          <span className="font-medium text-text">{x.label}:</span> {x.effect.summary}
                        </li>
                      ))}
                  </ul>
                </details>
              </section>

              <details className="rounded-[var(--card-radius)] border-2 border-dashed border-border px-5 py-4">
                <summary className="cursor-pointer text-sm font-medium">Might help, not proven</summary>
                <p className="mt-1 text-sm text-muted">Common advice the dataset did not measure. No target, no priority.</p>
                <ul className="mt-3 divide-y divide-border">
                  {UNPROVEN.map((item) => {
                    const detected = item.signal ? signals[item.signal] : null;
                    return (
                      <li key={item.id} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium text-text">{item.title}</p>
                          <span className="font-mono text-xs">{detected === null ? "not checked" : detected ? item.detectedLabel?.yes : item.detectedLabel?.no}</span>
                        </div>
                        <p className="text-sm text-muted">{item.why}</p>
                        <p className="text-xs text-muted">{NOT_MEASURED}</p>
                      </li>
                    );
                  })}
                </ul>
              </details>

              <details className="rounded-[var(--card-radius)] border border-border bg-surface px-5 py-4">
                <summary className="cursor-pointer text-sm font-medium">What we can&apos;t measure</summary>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
                  {cannotMeasure.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-muted">Only cited pages are in the data, so this says what influential pages look like, not what gets a page picked.</p>
              </details>

              <details className="rounded-[var(--card-radius)] border border-border bg-surface px-5 py-4">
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
            </div>
          </section>

          <div className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg">Check another page</h2>
              <Link href="/site" className="text-sm text-accent underline underline-offset-2">
                or a whole site &rarr;
              </Link>
            </div>
            <div className="mt-3">
              <Composer initialQuestion={input.question} initialIndustry={input.industry} expanded={Boolean(input.question)} allowDraft />
            </div>
          </div>
        </div>
      </Grid>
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
    <div className="mt-4 overflow-x-auto rounded-[var(--card-radius)] border border-border bg-surface">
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
