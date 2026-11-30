"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ActionCard, Callout, Card, CardBody, CardEyebrow, CardTitle, IssueCard, StatCard } from "@/components/cards";
import { Composer, INDUSTRY_LABELS } from "@/components/Composer";
import { PageTypeSpot } from "@/components/illustrations";
import { Grid } from "@/components/layout/Container";
import { actionStatus, buildActions, type ActionPoint, type ActionStatus } from "@/lib/actions";
import type { CheckResult } from "@/lib/checkTypes";
import type { MetricComparison } from "@/lib/compare";
import { clearHistory, loadHistory, saveSnapshot, snapshotFrom, type Snapshot, type SnapshotMetricKey } from "@/lib/history";
import { NOT_MEASURED, UNPROVEN } from "@/lib/unproven";
import { displayUrl } from "./CheckClient";
import { fmtValue, RangeBar, RangeLegend } from "./RangeBar";
import { pageKind } from "@/lib/pageKinds";
import { countsLine } from "@/lib/a11y/summary";
import { AgentsTab } from "./AgentsTab";
import { PeopleTab } from "./PeopleTab";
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

const JUMP = [
  { id: "blockers-title", label: "Blockers" },
  { id: "actions-title", label: "Checks" },
  { id: "unproven-title", label: "Not proven" },
  { id: "metrics-title", label: "Comparison" },
  { id: "formats-title", label: "Formats" },
];

/**
 * Results page (ADR 0019): from 1024 px, a sticky left column with the
 * summary, the checklist line and the actions on the page, and a right
 * column with blockers, checks, comparisons and the rest. One column below.
 */
export function ResultsView({ result, started, onRecheck }: { result: CheckResult; started: boolean; onRecheck: () => void }) {
  const router = useRouter();
  const { input, fetch: f, warnings, features, derived, signals, comparison, cannotMeasure, mode, issues, checklist, score } = result;
  const bandLabel = `${comparison.group.length_band} words`;
  const kind = mode === "url" ? pageKind(input.finalUrl || input.url) : null;
  const utility = kind?.kind === "utility" ? kind : null;
  const industryLabel = INDUSTRY_LABELS[comparison.group.industry] ?? comparison.group.industry;
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [cleared, setCleared] = useState(false);
  const [recorded, setRecorded] = useState(true);
  // Two tabs (ADR 0024): the GEO result, and the People checks that never touch the score. #people opens the second.
  const [tab, setTab] = useState<ResultsTab>("geo");
  const a11y = result.a11y ?? null;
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
  const clearIssues = issues.filter((i) => !i.found);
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
            <Card className="mt-4" padding="tight">
              <CardEyebrow>Readiness score</CardEyebrow>
              <p className="mt-1 flex items-baseline gap-2">
                <span className={`display text-6xl font-semibold tabular leading-none ${score.gated ? "text-warn" : ""}`}>{score.value}</span>
                <span className="text-sm text-muted">of 100</span>
              </p>
              <ul className="mt-3 space-y-1.5 text-xs" aria-label="How the score is built">
                {score.parts.map((p) => (
                  <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-2">
                    <span className="flex items-center gap-2">
                      <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${p.credit * 100}%` }} />
                      </span>
                      {p.label}
                    </span>
                    <span className="font-mono tabular text-muted">
                      {p.earned} / {p.max}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">
                {score.gated ? "A blocker sets it to 0 until fixed." : "Weights are the measured effects, nothing else."} Not a chance of being cited.{" "}
                <Link href="/methodology#score" className="underline underline-offset-2 hover:text-text">
                  How it is built
                </Link>
              </p>
            </Card>
            <div className="mt-3 grid grid-cols-2 gap-3" aria-label={checklist.line}>
              <StatCard
                label="Blockers found"
                value={`${checklist.blockers.found}`}
                unit={`of ${checklist.blockers.total}`}
                n={checklist.blockers.found ? `${checklist.blockers.hard} blocking, ${checklist.blockers.warnings} warning${checklist.blockers.warnings === 1 ? "" : "s"}` : undefined}
              />
              <StatCard label="Data-backed checks passing" value={`${checklist.checks.passing}`} unit={`of ${checklist.checks.total}`} n={comparison.actions.length ? `${comparison.actions.length} to change` : undefined} />
            </div>
            {a11y && (
              <p className="mt-3 text-sm text-muted">
                People checks: <span className="text-text">{countsLine(a11y.counts)}</span>.{" "}
                <button type="button" onClick={() => pickTab("people")} className="text-accent underline underline-offset-2">
                  See them
                </button>
                {a11y.agents && (
                  <>
                    <br />
                    Agents: <span className="text-text">{a11y.agents.line}</span>.{" "}
                    <button type="button" onClick={() => pickTab("agents")} className="text-accent underline underline-offset-2">
                      See them
                    </button>
                  </>
                )}{" "}
                <span className="text-xs">(not in the score)</span>
              </p>
            )}
            <p className="mt-3 text-sm text-muted">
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
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {mode === "url" && (
                <button
                  type="button"
                  onClick={onRecheck}
                  title="Fetches a fresh copy. A CDN may still serve the old page for a few minutes."
                  className="inline-flex items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90"
                >
                  Re-check
                </button>
              )}
              <button type="button" onClick={exportPdf} data-export-pdf className="inline-flex items-center rounded-full border border-border px-4 py-1.5 text-sm hover:border-accent hover:text-accent">
                Download PDF
              </button>
              {mode === "url" && history.length > 0 && !cleared && (
                <button
                  type="button"
                  onClick={onClear}
                  title="Removes this URL's checks from this browser"
                  className="inline-flex items-center rounded-full border border-border px-4 py-1.5 text-sm text-muted hover:text-text"
                >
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
                  The three page types &rarr;
                </Link>
              </div>
            </Card>

            {mode === "url" && (
              <div className="mt-4">
                <SiteTeaser url={input.finalUrl || input.url} industry={input.industry} />
              </div>
            )}

            <nav aria-label="On this page" className={`mt-6 hidden ${tab === "geo" ? "lg:block" : ""}`}>
              <ol className="space-y-1.5 text-sm">
                {JUMP.map((j) => (
                  <li key={j.id}>
                    <a href={`#${j.id}`} className="text-muted hover:text-text">
                      {j.label}
                    </a>
                  </li>
                ))}
                {previous && (
                  <li>
                    <a href="#change-title" className="text-muted hover:text-text">
                      Since your last check
                    </a>
                  </li>
                )}
              </ol>
            </nav>
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-8">
          {a11y && (
            <div role="tablist" aria-label="Result sections" className="mb-6 flex w-fit gap-1 rounded-full border border-border bg-surface-2 p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`panel-${t.id}`}
                  onClick={() => pickTab(t.id)}
                  className={`rounded-full px-4 py-1.5 text-sm transition-colors ${tab === t.id ? "bg-surface shadow-[var(--shadow)]" : "text-muted hover:text-text"}`}
                >
                  {t.label}
                  {t.id === "people" && a11y.counts.fail > 0 && <span className="ml-1.5 font-mono text-xs text-warn">{a11y.counts.fail}</span>}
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

          <div role={a11y ? "tabpanel" : undefined} id="panel-geo" aria-labelledby={a11y ? "tab-geo" : undefined} hidden={tab !== "geo"}>
          {(warnings.length > 0 || utility) && (
            <div className="rise rise-1 space-y-2">
              {utility && (
                <Callout variant="neutral" title="This looks like a utility page">
                  {utility.reason}: a privacy, contact or index page. AI answers rarely cite these for their substance, so a site run leaves it out of the site score and does not ask it for length or
                  formats. The checks below still ran.
                </Callout>
              )}
              {warnings.map((w) => (
                <Callout key={w.code} variant="warn">
                  {w.message}
                </Callout>
              ))}
            </div>
          )}

          <section className={`rise rise-1 ${warnings.length ? "mt-8" : ""}`} aria-labelledby="blockers-title">
            <h2 id="blockers-title" className="scroll-mt-24 text-xl">
              Blockers{" "}
              <span className="font-mono text-sm font-normal text-muted">
                {checklist.blockers.found} of {checklist.blockers.total}
              </span>
            </h2>
            <p className="mt-1 text-sm text-muted">Facts that stop an AI system from reading the page.</p>
            {foundIssues.length > 0 && (
              <ul className="mt-4 space-y-3">
                {foundIssues.map((i) => (
                  <li key={i.id}>
                    <IssueCard issue={i} status={previousBlockers && !previousBlockers.includes(i.id) ? "new" : null} />
                  </li>
                ))}
              </ul>
            )}
            {fixedBlockers.length > 0 && (
              <div className="mt-3">
                <Callout variant="neutral">
                  <span className="font-medium text-text">Fixed since the last check:</span> {fixedBlockers.map((id) => issues.find((i) => i.id === id)?.title.toLowerCase() ?? id).join(", ")}.
                </Callout>
              </div>
            )}
            <details className="mt-3 rounded-[var(--card-radius)] border border-border bg-surface px-5 py-3">
              <summary className="cursor-pointer text-sm font-medium">
                {clearIssues.length} check{clearIssues.length === 1 ? "" : "s"} passed
              </summary>
              <ul className="mt-2 space-y-1.5 text-sm">
                {clearIssues.map((i) => (
                  <li key={i.id} className="flex gap-2">
                    <span className="text-ok" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <span className="font-medium">{i.title}.</span> <span className="text-muted">{i.fix}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </section>

          <section className="rise rise-2 mt-10" aria-labelledby="actions-title">
            <h2 id="actions-title" className="scroll-mt-24 text-xl">
              Data-backed checks{" "}
              <span className="font-mono text-sm font-normal text-muted">
                {checklist.checks.passing} of {checklist.checks.total} passing
              </span>
            </h2>
            <p className="mt-1 text-sm text-muted">
              Only metrics with a measured effect. Targets are for {bandLabel}, {industryLabel.toLowerCase()}.
            </p>
            {comparison.actions.length === 0 ? (
              <div className="mt-4">
                <Callout variant="neutral" title="Nothing to change on the measured metrics">
                  Every check with a measured effect passes.
                </Callout>
              </div>
            ) : (
              <ol className="mt-4 space-y-3">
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
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {checklist.checks.items.map((c) => (
                <li key={c.id} className="flex items-start gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
                  <span className={c.status === "fail" ? "text-warn" : c.status === "pass" ? "text-ok" : "text-muted"} aria-hidden="true">
                    {c.status === "fail" ? "✕" : c.status === "pass" ? "✓" : "–"}
                  </span>
                  <span>
                    <span className="font-medium">{c.label}</span>
                    <span className="sr-only">: {c.status === "fail" ? "failing" : c.status === "pass" ? "passing" : "no action"}</span>
                    <span className="block text-xs text-muted">{c.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rise rise-2 mt-10" aria-labelledby="unproven-title">
            <Callout variant="not-proven">
              <h2 id="unproven-title" className="scroll-mt-24 text-xl text-text">
                Might help, not proven
              </h2>
              <p className="mt-1 text-sm">Common advice the dataset did not measure. No target, no priority.</p>
              <ul className="mt-4 divide-y divide-border">
                {UNPROVEN.map((item) => {
                  const detected = item.signal ? signals[item.signal] : null;
                  return (
                    <li key={item.id} className="py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-medium text-text">{item.title}</p>
                        <span className="font-mono text-xs">{detected === null ? "not checked" : detected ? item.detectedLabel?.yes : item.detectedLabel?.no}</span>
                      </div>
                      <p className="text-sm">{item.why}</p>
                      <p className="text-xs">{NOT_MEASURED}</p>
                    </li>
                  );
                })}
              </ul>
            </Callout>
          </section>

          {previous && (
            <section className="rise rise-3 mt-10" aria-labelledby="change-title">
              <h2 id="change-title" className="scroll-mt-24 text-xl">
                Since your last check
              </h2>
              <p className="mt-1 text-sm text-muted">
                Previous check {new Date(previous.checkedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Shows that the page moved toward what top sources look like, not
                that it will be cited more.
              </p>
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

          <section className="rise rise-3 mt-10" aria-labelledby="metrics-title">
            <h2 id="metrics-title" className="scroll-mt-24 text-xl">
              How your page compares
            </h2>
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

          <section className="mt-10" aria-labelledby="formats-title">
            <h2 id="formats-title" className="scroll-mt-24 text-xl">
              Content formats
            </h2>
            <p className="mt-1 text-sm text-muted">Same text patterns as the dataset. The percentage is the share of top sources with it.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {comparison.formats.map((x) => (
                <li key={x.key} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${x.present ? "border-accent/40 bg-accent-soft" : "border-border bg-surface"}`}>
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

          <section className="mt-10" aria-labelledby="limits-title">
            <h2 id="limits-title" className="text-xl">
              What we can&apos;t measure
            </h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {cannotMeasure.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">Not a ranking score. Only cited pages are in the data, so this says what influential pages look like, not what gets a page picked.</p>
          </section>

          <details className="mt-10 rounded-[var(--card-radius)] border border-border bg-surface px-5 py-4">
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
