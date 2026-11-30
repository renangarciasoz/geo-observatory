"use client";

import Link from "next/link";
import { Card, CardEyebrow, StatCard } from "@/components/cards";
import { BarsWithCI } from "@/components/charts/BarsWithCI";
import { fmtValue, RangeBar, RangeLegend } from "@/components/results/RangeBar";
import { PEOPLE_RULES } from "@/lib/a11y/rules";
import { BLOCKER_RULES } from "@/lib/blockers";
import type { SiteRun } from "@/lib/checkTypes";
import { FORMAT_LABELS } from "@/lib/effects";
import { INDUSTRY_LABELS } from "@/components/Composer";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import { plateauBand } from "@/lib/score";
import { contentPages, dominantBand, formatCounts, questionSummary, scoreBuckets, siteLine, siteRanges, siteScore, STATUS_LABELS, STATUS_ORDER, statusBuckets, summarize, type PageStatus } from "@/lib/siteStore";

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
  const formats = formatCounts(run);
  const plateau = plateauBand();
  const total = run.pages.length;
  const n = (v: number) => v.toLocaleString("en-US");
  const pct = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : "0%");

  const content = contentPages(run);
  const issueRows = BLOCKER_RULES.map((r) => ({ label: r.title, value: run.pages.filter((p) => p.issues.some((i) => i.id === r.id)).length, severity: r.severity }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const unfetched = run.pages.filter((p) => !p.ok).length;
  if (unfetched) issueRows.unshift({ label: "Could not be fetched", value: unfetched, severity: "blocker" });
  const checkRows = Object.keys(CHECK_LABELS)
    .map((id) => ({ label: CHECK_LABELS[id], value: content.filter((p) => p.failing.some((c) => c.id === id)).length }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const topIssue = issueRows[0];
  const q = questionSummary(run);
  // People checks (ADR 0024): pages with at least one failing rule, by rule. Outside the score.
  const a11yPages = run.pages.filter((p) => p.ok && p.a11y);
  const a11yRows = PEOPLE_RULES.map((r) => ({ label: r.title, value: a11yPages.filter((p) => p.a11y!.failing.some((f) => f.id === r.id)).length }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const a11yFailingPages = a11yPages.filter((p) => p.a11y!.fail > 0).length;
  const agentPages = a11yPages.filter((p) => p.a11y!.agents);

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
            Mean over {n(s.content)} content page{s.content === 1 ? "" : "s"}; a page that could not be fetched counts as 0
            {s.utility ? `; ${n(s.utility)} utility page${s.utility === 1 ? "" : "s"} (privacy, contact, index) left out` : ""}. How much of what the top sources measurably do, these pages do. Not a chance of
            being cited.{" "}
            <Link href="/methodology#score" className="underline underline-offset-2 hover:text-text">
              How it is built
            </Link>
          </p>
        </Card>
        <figure className="lg:col-span-8">
          <figcaption className="mb-2 text-sm font-medium">Content pages by score</figcaption>
          <BarsWithCI rows={dist.map((d) => ({ label: d.bucket, value: d.pages, note: s.content ? `${Math.round((d.pages / s.content) * 100)}%` : undefined }))} max={Math.max(...dist.map((d) => d.pages), 1)} digits={0} />
        </figure>
      </div>

      {q && (
        <Card as="section" aria-labelledby="your-question" padding="tight">
          <CardEyebrow>Your question</CardEyebrow>
          <h4 id="your-question" className="mt-1 text-base font-medium">
            &ldquo;{q.question}&rdquo;
          </h4>
          <p className="mt-2 text-sm text-muted">
            A &ldquo;{q.label}&rdquo; question by the dataset&apos;s own rules.
            {q.medianInfluence
              ? ` Pages cited for ${q.label} questions had a median influence percentile of ${q.medianInfluence.value.toFixed(1)}${q.medianInfluence.lo !== null && q.medianInfluence.hi !== null ? ` (95% CI ${q.medianInfluence.lo.toFixed(1)} to ${q.medianInfluence.hi.toFixed(1)})` : ""}, platforms pooled.`
              : " Too few answers of this type in the data for a number."}
            {q.sourcesPerAnswer.length ? ` Sources per answer: ${q.sourcesPerAnswer.map((p) => `${PLATFORMS[p.platform as PlatformKey]?.label ?? p.platform} ${p.value.toFixed(1)}`).join(", ")}.` : ""}{" "}
            <Link href="/posts/question-types" className="underline underline-offset-2 hover:text-text">
              The question types post
            </Link>
          </p>
          {q.matches.length ? (
            <>
              <p className="mt-3 text-sm">Pages whose title shares words with the question (the title match the dataset measured), best first:</p>
              <ol className="mt-1 space-y-1 text-sm">
                {q.matches.map((m) => (
                  <li key={m.url} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs tabular text-muted">{Math.round(m.titleMatch * 100)}%</span>
                    <a href={`/check?url=${encodeURIComponent(m.url)}&q=${encodeURIComponent(q.question)}`} target="_blank" rel="noopener nofollow" className="text-accent underline underline-offset-2">
                      {m.title || m.url}
                    </a>
                    {m.score !== null && <span className="font-mono text-xs tabular text-muted">score {m.score}</span>}
                  </li>
                ))}
              </ol>
              {q.unmatched > 0 && <p className="mt-1 text-xs text-muted">{n(q.unmatched)} other content pages share no word with it.</p>}
            </>
          ) : (
            <p className="mt-3 text-sm">No page title on this site shares a word with the question. Top sources matched the question in their title more often than the other cited pages; see the question types post for the numbers.</p>
          )}
        </Card>
      )}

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
        <StatCard label="No blockers" value={n(s.checked - s.withBlockers)} unit={pct(s.checked - s.withBlockers)} source="7 technical rules" />
        <StatCard label="Every data-backed check passes" value={n(s.passingAll)} unit={s.content ? `of ${n(s.content)} content pages` : undefined} source="length and the two formats with a measured effect" />
        <StatCard label="Most common issue" value={topIssue ? n(topIssue.value) : "0"} unit={topIssue ? `pages: ${topIssue.label}` : "pages with an issue"} />
      </div>

      {ranges.length > 0 && band && (
        <figure>
          <figcaption className="mb-1 text-sm font-medium">Your pages against the top sources</figcaption>
          <p className="mb-3 text-xs text-muted">
            The median of your content pages, next to the middle half of the number one sources at {band} words{run.industry !== "all" ? `, ${(INDUSTRY_LABELS[run.industry] ?? run.industry).toLowerCase()}` : ""} (your most
            common length band). The numbers under each bar are the top sources&apos; first and third quartiles; the dot is your median; hover or focus a bar for all three.
          </p>
          <RangeLegend />

          <h4 className="mt-4 text-sm font-medium">In the score: words and the two formats</h4>
          <ul className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {ranges
              .filter((r) => r.measured)
              .map((r) => (
                <li key={r.key} className="grid grid-cols-[150px_1fr] items-center gap-3 text-sm">
                  <span>
                    {r.label}
                    <span className="block font-mono text-xs tabular">
                      yours {fmtValue(r.value, r.format)} <span className="text-muted">· top {fmtValue(r.top.p50, r.format)}</span>
                    </span>
                  </span>
                  <RangeBar value={r.value} top={r.top} format={r.format} label={r.label} />
                </li>
              ))}
            {formats && (
              <li className="text-sm">
                <span className="block">Definition and comparison</span>
                <span className="block font-mono text-xs tabular">
                  definition on {n(formats.definition)} of {n(formats.pages)} pages <span className="text-muted">·</span> comparison on {n(formats.comparison)} of {n(formats.pages)}
                </span>
              </li>
            )}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Length credit is full from {plateau} words, where the influence curve flattens, so a median below the top sources&apos; middle half here can still score 100: the data stops rewarding
            words before the top sources stop having them. A definition and a comparison each count once per page.
          </p>

          <h4 className="mt-5 text-sm font-medium">Context: no measured effect, not in the score</h4>
          <ul className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {ranges
              .filter((r) => !r.measured)
              .map((r) => (
                <li key={r.key} className="grid grid-cols-[150px_1fr] items-center gap-3 text-sm">
                  <span>
                    {r.label}
                    <span className="block font-mono text-xs tabular">
                      yours {fmtValue(r.value, r.format)} <span className="text-muted">· top {fmtValue(r.top.p50, r.format)}</span>
                    </span>
                  </span>
                  <RangeBar value={r.value} top={r.top} format={r.format} label={r.label} />
                </li>
              ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Sitting below or above the top sources here changes nothing in the score. The dataset exported no effect for headings, paragraphs, lists, links or images, and inside a length band
            structure barely moves influence, so these bars show where you stand without saying it is good or bad.{" "}
            <Link href="/posts/structure" className="underline underline-offset-2 hover:text-text">
              The structure post
            </Link>
          </p>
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
            <figcaption className="mb-2 text-sm font-medium">Data-backed checks failing, content pages affected</figcaption>
            {checkRows.length ? (
              <BarsWithCI rows={checkRows.map((r) => ({ label: r.label, value: r.value, note: s.content ? `${Math.round((r.value / s.content) * 100)}%` : undefined }))} max={Math.max(s.content, 1)} digits={0} />
            ) : (
              <p className="text-sm text-muted">Every fetched page passes the checks with a measured effect.</p>
            )}
          </figure>
        </div>
      )}

      {a11yPages.length > 0 && (
        <figure data-site-people>
          <figcaption className="mb-2 text-sm font-medium">
            People checks failing, pages affected{" "}
            <span className="font-normal text-muted">
              ({n(a11yFailingPages)} of {n(a11yPages.length)} page{a11yPages.length === 1 ? "" : "s"} with at least one; not part of the score)
            </span>
          </figcaption>
          {a11yRows.length ? (
            <BarsWithCI rows={a11yRows.map((r) => ({ label: r.label, value: r.value, note: `${Math.round((r.value / a11yPages.length) * 100)}%` }))} max={Math.max(a11yPages.length, 1)} digits={0} />
          ) : (
            <p className="text-sm text-muted">Every fetched page passes the rules that run on the markup.</p>
          )}
          <p className="mt-2 text-xs text-muted">WCAG 2.2 rules on the server HTML only. Automated checks find part of the problems; open a page&apos;s full check for the evidence and what is not checked.</p>
          {agentPages.length > 0 && (
            <p className="mt-3 text-sm" data-site-agents>
              <span className="font-medium">Agents:</span> {agentPages.filter((p) => p.a11y!.agents!.read.pass === p.a11y!.agents!.read.total).length} of {agentPages.length} pages pass every Read rule, {agentPages.filter((p) => p.a11y!.agents!.act.pass === p.a11y!.agents!.act.total).length} every Act rule, {agentPages.filter((p) => p.a11y!.agents!.declare.pass > 0).length} declare at least one thing. <span className="text-muted">Not proven to change agent success yet.</span>
            </p>
          )}
        </figure>
      )}
    </section>
  );
}
