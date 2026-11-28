"use client";

import Link from "next/link";
import type { CheckResult } from "@/lib/checkTypes";
import { Composer, INDUSTRY_LABELS } from "@/components/Composer";
import { Callout, Card, Tag } from "@/components/ui";
import type { MetricComparison, Where } from "@/lib/compare";
import { displayUrl } from "./CheckClient";

const WHERE_TEXT: Record<Where, string> = { below: "below", within: "within", above: "above" };
const WHERE_CLASS: Record<Where, string> = {
  below: "text-warn",
  within: "text-ok",
  above: "text-text",
};

function fmt(value: number, format: MetricComparison["format"]): string {
  if (format === "ratio") return `${Math.round(value * 100)}%`;
  if (format === "one") return value.toFixed(1);
  return Math.round(value).toLocaleString("en-US");
}

export function ResultsView({ result }: { result: CheckResult }) {
  const { input, fetch: f, warnings, features, derived, comparison, cannotMeasure } = result;
  const bandLabel = `${comparison.group.length_band} words`;
  const industryLabel = INDUSTRY_LABELS[comparison.group.industry] ?? comparison.group.industry;

  return (
    <div className="mx-auto max-w-[760px]">
      <Link href="/" className="text-sm text-muted hover:text-text">
        &larr; Check another page
      </Link>

      <header className="mt-4">
        <h1 className="break-all text-xl font-semibold tracking-tight sm:text-2xl">{displayUrl(input.finalUrl)}</h1>
        <p className="mt-1 text-sm text-muted">
          {f.title ? <span className="text-text">{f.title}</span> : "No title found"} &middot; fetched in {(f.elapsedMs / 1000).toFixed(1)} s
        </p>
        <p className="mt-1 text-sm text-muted">
          {input.question ? (
            <>
              Question: <span className="text-text">&ldquo;{input.question}&rdquo;</span> &middot;{" "}
            </>
          ) : null}
          Industry: {INDUSTRY_LABELS[input.industry] ?? input.industry}
        </p>
      </header>

      {warnings.length > 0 && (
        <div className="mt-6 space-y-2">
          {warnings.map((w) => (
            <Callout key={w.code} tone="warn">
              {w.message}
            </Callout>
          ))}
        </div>
      )}

      <Card className="mt-8">
        <p className="text-xs text-muted">Closest page type</p>
        <p className="mt-1 text-lg font-semibold tracking-tight">{comparison.pageType.name}</p>
        <p className="mt-1 text-sm text-muted">{comparison.pageType.description}</p>
        <p className="mt-3 text-sm">
          <Link href="/page-types" className="text-accent underline underline-offset-2">
            The three page types &rarr;
          </Link>
        </p>
      </Card>

      <section className="mt-10" aria-labelledby="metrics-title">
        <h2 id="metrics-title" className="text-xl font-semibold tracking-tight">
          Your page vs top sources
        </h2>
        <p className="mt-1 text-sm text-muted">
          Top sources are pages that were the number one source of their answer. This group: {bandLabel}, {industryLabel.toLowerCase()},{" "}
          {comparison.group.n_top.toLocaleString("en-US")} top sources and {comparison.group.n_rest.toLocaleString("en-US")} other cited pages.
        </p>
        <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 font-medium">
                  Metric
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  You
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Top sources, middle half
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Where
                </th>
              </tr>
            </thead>
            <tbody>
              {comparison.metrics.map((m) => (
                <tr key={m.key} className="border-b border-border last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-normal">
                    {m.label}
                  </th>
                  <td className="px-4 py-3 font-mono tabular-nums">{fmt(m.value, m.format)}</td>
                  <td className="px-4 py-3">
                    <RangeBar metric={m} />
                  </td>
                  <td className={`px-4 py-3 font-medium ${WHERE_CLASS[m.where]}`}>{WHERE_TEXT[m.where]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">
          Middle half = 25th to 75th percentile of top sources. The tick is their median. &ldquo;Within&rdquo; means your value sits in that range.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="formats-title">
        <h2 id="formats-title" className="text-xl font-semibold tracking-tight">
          Content formats
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          {comparison.formats.map((x) => (
            <div key={x.key} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
              <p className="text-sm font-medium">
                <span aria-hidden="true">{x.present ? "✓ " : "– "}</span>
                {x.label}
              </p>
              <p className="mt-1 text-xs text-muted">{x.present ? "Present" : "Not found"}</p>
              <p className="mt-2 text-xs text-muted">
                {Math.round(x.topRate * 100)}% of top sources have it
              </p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Detected with the same text patterns the dataset used, so a definition means a sentence like &ldquo;X is a&hellip;&rdquo; or &ldquo;X refers to&hellip;&rdquo;. {derived.n_formats} of 5 found.
        </p>
      </section>

      <section className="mt-10" aria-labelledby="suggestions-title">
        <h2 id="suggestions-title" className="text-xl font-semibold tracking-tight">
          What pages like yours tend to do
        </h2>
        <div className="mt-4 space-y-3">
          {comparison.suggestions.map((s) => (
            <Card key={s.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{s.title}</p>
                <Tag>{s.kind === "do" ? "worth a change" : "good to know"}</Tag>
              </div>
              <p className="text-sm text-muted">{s.body}</p>
              <Link href={s.href} className="text-sm text-accent underline underline-offset-2">
                {s.finding} finding &rarr;
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="limits-title">
        <h2 id="limits-title" className="text-xl font-semibold tracking-tight">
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
              <dd className="font-mono tabular-nums">{typeof v === "boolean" ? (v ? "yes" : "no") : String(v)}</dd>
            </div>
          ))}
        </dl>
      </details>

      <div className="mt-12">
        <h2 className="text-lg font-semibold tracking-tight">Check another page</h2>
        <div className="mt-3">
          <Composer initialQuestion={input.question} initialIndustry={input.industry} expanded={Boolean(input.question)} />
        </div>
      </div>
    </div>
  );
}

/** Tiny SVG: the top-source middle half as a band, their median as a tick, your value as a dot. */
function RangeBar({ metric }: { metric: MetricComparison }) {
  const { top, value, restMedian, format } = metric;
  const lo = Math.min(top.p25, value, restMedian ?? top.p25);
  const hi = Math.max(top.p75, value, restMedian ?? top.p75);
  const pad = (hi - lo) * 0.12 || 1;
  const min = Math.max(0, lo - pad);
  const max = hi + pad;
  const x = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-muted">{fmt(top.p25, format)}</span>
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" className="h-3 w-full min-w-[100px]" aria-hidden="true">
        <rect x={x(top.p25)} y="3" width={Math.max(x(top.p75) - x(top.p25), 0.5)} height="6" rx="1" className="fill-border" />
        <rect x={x(top.p50) - 0.4} y="1" width="0.8" height="10" className="fill-muted" />
        <circle cx={x(value)} cy="6" r="3" className="fill-accent" />
      </svg>
      <span className="w-12 shrink-0 font-mono text-xs tabular-nums text-muted">{fmt(top.p75, format)}</span>
    </div>
  );
}
