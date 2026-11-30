"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { computeAudits } from "@/lib/audits";
import type { CheckResult } from "@/lib/checkTypes";
import { pageKind } from "@/lib/pageKinds";
import { SITE_URL } from "@/lib/siteMeta";
import { EVIDENCE_LABEL, SCORE_LABEL } from "@/lib/weights";
import { NOT_MEASURED, UNPROVEN } from "@/lib/unproven";
import { evidenceLine } from "@/components/cards";
import { criterion, criterionUrl } from "@/lib/a11y/criteria";
import { NOT_CHECKED, PARTLY_CHECKED } from "@/lib/a11y/notChecked";
import { countsLine } from "@/lib/a11y/summary";
import { displayUrl } from "./CheckClient";
import { BASIS_LABEL, RENDER_COMMAND, STATUS_LABEL } from "./PeopleTab";
import { REPORT_KEY } from "./ResultsView";

/**
 * A print-friendly copy of a check. The result comes from sessionStorage,
 * put there by the "Download PDF" button; the PDF is made by the browser's
 * print dialog, so nothing is generated or stored on the server.
 */
export function ReportView() {
  const [result, setResult] = useState<CheckResult | null | undefined>(undefined);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(REPORT_KEY);
      setResult(raw ? (JSON.parse(raw) as CheckResult) : null);
    } catch {
      setResult(null);
    }
  }, []);

  if (result === undefined) return <p className="px-4 py-12 text-sm text-muted">Loading&hellip;</p>;
  if (result === null) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-12">
        <h1 className="text-2xl">No report to show</h1>
        <p className="mt-2 text-muted">Run a check first, then use &ldquo;Download PDF&rdquo; on the results page. Reports are not stored anywhere.</p>
        <p className="mt-4">
          <Link href="/" className="text-accent underline underline-offset-2">
            Check a page &rarr;
          </Link>
        </p>
      </div>
    );
  }

  const found = result.issues.filter((i) => i.found);
  // Results saved before ADR 0027 carry no overall: recompute it from what they do carry.
  const overall =
    result.overall ??
    computeAudits({
      wordCount: result.features.word_count,
      formats: { definition: result.features.has_definition, comparison: result.features.has_comparison },
      issues: result.issues,
      a11y: result.a11y ?? null,
      kind: result.mode === "url" && pageKind(result.input.finalUrl || result.input.url).kind === "utility" ? "utility" : "content",
    });
  const date = new Date(result.checkedAt).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });
  const subject = result.mode === "draft" ? result.fetch.title || "Draft" : displayUrl(result.input.finalUrl);

  return (
    <div className="report mx-auto max-w-[760px] px-4 py-8 sm:px-6" data-report>
      <div className="no-print mb-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => window.print()} className="inline-flex items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
          Download PDF
        </button>
        <span className="text-xs text-muted">Uses your browser&apos;s print dialog. Choose &ldquo;Save as PDF&rdquo;. Nothing is sent or stored.</span>
        <Link href="/check" className="ml-auto text-sm text-muted hover:text-text">
          &larr; Back
        </Link>
      </div>

      <header className="border-b border-border pb-4">
        <div className="flex items-center gap-2 text-sm text-muted">
          <LogoMark size={20} /> geo-observatory page check
        </div>
        <h1 className="mt-2 break-all text-2xl">{subject}</h1>
        <p className="mt-1 text-sm text-muted">
          {date}
          {result.input.question ? ` · Question: “${result.input.question}”` : ""} · Industry: {result.input.industry}
        </p>
        <p className="mt-3 text-sm">
          <span className="font-mono text-lg font-medium tabular">Readiness score {overall.value} of 100</span>
          <span className="text-muted"> · {overall.categories.map((c) => `${c.label} ${c.score === null ? "n/a" : c.score}`).join(" · ")}</span>
        </p>
        <p className="mt-1 text-xs text-muted">
          {SCORE_LABEL} Weights and badges: {SITE_URL}/methodology#score
        </p>
      </header>

      <section className="mt-6" data-report-audits>
        <h2 className="text-lg">Failing audits, most points first</h2>
        {overall.categories.every((c) => !c.audits.some((a) => a.status === "fail")) ? (
          <p className="mt-1 text-sm text-muted">Every scored audit passes.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 pr-3 font-medium">Category</th>
                <th className="py-1 pr-3 font-medium">Audit</th>
                <th className="py-1 pr-3 font-medium">Evidence</th>
                <th className="py-1 pr-3 font-medium">Points lost</th>
                <th className="py-1 font-medium">Fix</th>
              </tr>
            </thead>
            <tbody>
              {overall.categories.flatMap((c) =>
                c.audits
                  .filter((a) => a.status === "fail")
                  .sort((a, b) => b.max - b.earned - (a.max - a.earned))
                  .map((a) => (
                    <tr key={`${c.id}-${a.id}`} className="border-t border-border align-top">
                      <td className="py-2 pr-3 text-muted">{c.label}</td>
                      <td className="py-2 pr-3">
                        {a.title}
                        <span className="block text-xs text-muted">{a.detail}</span>
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs">{EVIDENCE_LABEL[a.evidence]}</td>
                      <td className="py-2 pr-3 font-mono text-xs tabular">{(a.max - a.earned).toFixed(a.max - a.earned < 1 ? 1 : 0)}</td>
                      <td className="py-2 text-muted">{a.fix}</td>
                    </tr>
                  )),
              )}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-6">
        <h2 className="text-lg">Blockers</h2>
        {found.length === 0 ? (
          <p className="mt-1 text-sm text-muted">None of the {result.issues.length} rules found a problem.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 pr-3 font-medium">Severity</th>
                <th className="py-1 pr-3 font-medium">Rule</th>
                <th className="py-1 pr-3 font-medium">Evidence</th>
                <th className="py-1 font-medium">Fix</th>
              </tr>
            </thead>
            <tbody>
              {found.map((i) => (
                <tr key={i.id} className="border-t border-border align-top">
                  <td className="py-2 pr-3 font-mono text-xs uppercase">{i.severity}</td>
                  <td className="py-2 pr-3">{i.title}</td>
                  <td className="py-2 pr-3 break-all font-mono text-xs">{i.evidence}</td>
                  <td className="py-2 text-muted">{i.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-muted">Passed: {result.issues.filter((i) => !i.found).map((i) => i.title).join(", ")}.</p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg">Data-backed checks</h2>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {result.checklist.checks.items.map((c) => (
            <li key={c.id}>
              <span className="font-mono text-xs">{c.status === "fail" ? "✕" : c.status === "pass" ? "✓" : "–"}</span> {c.label}
              <span className="text-muted"> · {c.note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="text-lg">What to change</h2>
        {result.comparison.actions.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nothing outside the top-source range with a measured effect.</p>
        ) : (
          <ol className="mt-2 space-y-3 text-sm">
            {result.comparison.actions.map((a, i) => (
              <li key={a.id} className="rounded-lg border border-border p-3">
                <p className="font-semibold">
                  {i + 1}. {a.title} <span className="font-mono text-xs font-normal text-muted">{a.effect.estimate > 0 ? "+" : ""}{a.effect.estimate.toFixed(1)} points</span>
                </p>
                <p>{a.change}</p>
                <p className="text-muted">
                  {a.current.label} → {a.target.label}
                </p>
                <p className="text-xs text-muted">{evidenceLine(a)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-6 rounded-lg border-2 border-dashed border-border p-3">
        <h2 className="text-lg">Might help, not proven</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {UNPROVEN.map((item) => {
            const detected = item.signal ? result.signals[item.signal] : null;
            return (
              <li key={item.id}>
                <span className="font-medium">{item.title}</span>
                <span className="font-mono text-xs text-muted"> · {detected === null ? "not checked" : detected ? item.detectedLabel?.yes : item.detectedLabel?.no}</span>
                <span className="block text-xs text-muted">
                  {item.why} {NOT_MEASURED}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {result.a11y && (
        <section className="mt-8 border-t border-border pt-4" data-report-people>
          <h2 className="text-lg">Accessibility for people</h2>
          <p className="mt-1 text-sm text-muted">
            WCAG 2.2 level A and AA rules on the HTML the server sent, grouped by criterion. The People category of the score. <span className="font-mono">{countsLine(result.a11y.counts)}</span>.
          </p>
          <p className="mt-2 text-sm">
            <span className="font-medium">{result.a11y.caveat.text}</span>
          </p>
          <ul className="mt-1 text-xs text-muted">
            {result.a11y.caveat.sources.map((s) => (
              <li key={s.url}>
                {s.label} ({s.url}), checked {s.checked}.
              </li>
            ))}
          </ul>
          {(() => {
            const live = result.a11y.people.filter((r) => r.status === "fail" || r.status === "needs_review" || r.status === "advice");
            const passed = result.a11y.people.filter((r) => r.status === "pass");
            const rendered = result.a11y.people.filter((r) => r.status === "not_checked");
            return (
              <>
                {live.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">Every rule that runs on the markup passed.</p>
                ) : (
                  <table className="mt-3 w-full text-sm">
                    <thead className="text-left text-xs text-muted">
                      <tr>
                        <th className="py-1 pr-3 font-medium">Status</th>
                        <th className="py-1 pr-3 font-medium">Criterion</th>
                        <th className="py-1 pr-3 font-medium">Rule and evidence</th>
                        <th className="py-1 font-medium">Fix</th>
                      </tr>
                    </thead>
                    <tbody>
                      {live.map((r) => (
                        <tr key={r.id} className="border-t border-border align-top">
                          <td className="py-2 pr-3 font-mono text-xs uppercase">{STATUS_LABEL[r.status]}</td>
                          <td className="py-2 pr-3 text-xs">
                            {r.criteria.map((c) => (
                              <span key={c} className="block">
                                {c} {criterion(c).name}
                              </span>
                            ))}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="font-medium">{r.title}</span>
                            <span className="text-muted"> · {r.count} element{r.count === 1 ? "" : "s"}</span>
                            <ul className="mt-1 space-y-0.5 font-mono text-xs">
                              {r.items.slice(0, 5).map((it, i) => (
                                <li key={`${it.selector}-${i}`} className="break-all">
                                  {it.selector}: {it.snippet}
                                  {it.note ? ` (${it.note})` : ""}
                                </li>
                              ))}
                              {r.count > 5 && <li className="text-muted">and {r.count - 5} more</li>}
                            </ul>
                          </td>
                          <td className="py-2 text-muted">{r.fix}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="mt-2 text-xs text-muted">Passed: {passed.map((r) => r.title).join(", ")}.</p>
                <p className="mt-1 text-xs text-muted">
                  Not run here, need a browser ({RENDER_COMMAND}): {rendered.map((r) => r.title).join(", ")}.
                </p>
                <p className="mt-1 text-xs text-muted">
                  Accessibility tree, approximate from the HTML: {result.a11y.tree.interactiveCount} control{result.a11y.tree.interactiveCount === 1 ? "" : "s"}, {result.a11y.tree.unnamedCount} without a name.
                </p>
              </>
            );
          })()}
          <h3 className="mt-4 text-base font-medium">What this doesn&apos;t check</h3>
          <p className="mt-1 text-xs text-muted">Level A and AA criteria that need a person, several pages, or an action on the page. A page passing everything above can still fail any of them.</p>
          <ul className="mt-1 columns-2 text-xs">
            {NOT_CHECKED.map((n) => (
              <li key={n.criterion.id} className="break-inside-avoid">
                <a href={criterionUrl(n.criterion.id)}>
                  {n.criterion.id} {n.criterion.name}
                </a>
                <span className="text-muted"> · {n.why}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Checked only in part: {PARTLY_CHECKED.map((p) => `${p.id} ${criterion(p.id).name} (${p.what})`).join("; ")}.
          </p>
        </section>
      )}

      {result.a11y?.agents && (
        <section className="mt-8 border-t border-border pt-4" data-report-agents>
          <h2 className="text-lg">Agents</h2>
          <p className="mt-1 text-sm">
            <span className="font-mono text-base font-medium">{result.a11y.agents.line}</span>
            <span className="text-muted"> · {result.a11y.agents.label} The Agents category of the score, with small editorial weights for what is not proven. Act results {BASIS_LABEL[result.a11y.agents.basis]}.</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            Accessibility tree, approximate from the HTML: {result.a11y.tree.interactiveCount} control{result.a11y.tree.interactiveCount === 1 ? "" : "s"}, {result.a11y.tree.unnamedCount} without a name.
          </p>
          {(["read", "act", "declare"] as const).map((g) => {
            const rules = result.a11y!.agents![g];
            return (
              <div key={g} className="mt-3">
                <h3 className="text-base font-medium">
                  {g === "read" ? "Read" : g === "act" ? "Act" : "Declare"} <span className="font-mono text-xs font-normal text-muted">{rules.filter((r) => r.status === "pass").length} of {rules.length}</span>
                </h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {rules.map((r) => (
                    <li key={r.id}>
                      <span className="font-mono text-xs uppercase">{STATUS_LABEL[r.status]}</span> <span className="font-medium">{r.title}</span>
                      {r.tag === "EXPERIMENT" ? <span className="text-xs text-muted"> · not proven</span> : null}
                      {r.status === "fail" || r.status === "needs_review" ? (
                        <ul className="ml-4 font-mono text-xs">
                          {r.items.slice(0, 4).map((it, i) => (
                            <li key={`${it.selector}-${i}`} className="break-all">
                              {it.selector}: {it.snippet}
                              {it.note ? ` (${it.note})` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-muted"> · {r.note}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      <footer className="mt-8 border-t border-border pt-3 text-xs text-muted">
        This compares page features with the pages that were the number one source of an AI answer. It is not a ranking score and does not predict whether the page will be cited. Data: GEO Citation Lab
        (CC BY 4.0). Effects from a linear model on influence percentile; see the methodology page.
      </footer>
    </div>
  );
}
