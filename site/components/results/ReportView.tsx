"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/Logo";
import type { CheckResult } from "@/lib/checkTypes";
import { NOT_MEASURED, UNPROVEN } from "@/lib/unproven";
import { evidenceLine } from "@/components/cards";
import { displayUrl } from "./CheckClient";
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
          <span className="font-mono text-lg font-medium tabular">Readiness score {result.score?.value ?? "–"} of 100</span>
          <span className="text-muted"> · {result.score?.note ?? ""}</span>
        </p>
        <p className="mt-1 font-mono text-sm tabular">{result.checklist.line}</p>
      </header>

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

      <footer className="mt-8 border-t border-border pt-3 text-xs text-muted">
        This compares page features with the pages that were the number one source of an AI answer. It is not a ranking score and does not predict whether the page will be cited. Data: GEO Citation Lab
        (CC BY 4.0). Effects from a linear model on influence percentile; see the methodology page.
      </footer>
    </div>
  );
}
