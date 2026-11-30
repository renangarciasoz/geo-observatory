/**
 * Counts and the per-page summary of an accessibility report. No DOM
 * library here, so the browser (site runs, the results page) can import it.
 */
import { criterionOrder } from "./criteria";
import type { A11yCounts, A11yPageSummary, A11yReport, A11yResult, A11ySource, AgentsSubgroup, Tally } from "./types";

export const CAVEAT_TEXT = "Automated checks find part of the problems. Passing them does not make a page accessible.";

/** The two measurements behind the caveat, quoted with their dates and limits (docs/accessibility.md). */
export const CAVEAT_SOURCES: A11ySource[] = [
  {
    label: "Deque, 2021: 57% of issues by volume found by automated rules, across 13,000 pages; vendor-published, about its own tool",
    url: "https://www.deque.com/blog/automated-testing-study-identifies-57-percent-of-digital-accessibility-issues/",
    checked: "2026-11-30",
  },
  {
    label: "UK Government Digital Service, 2017: 29% of 143 known barriers missed by every tool tested; the best single tool found 37%",
    url: "https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/",
    checked: "2026-11-30",
  },
];

/** Rendered rules in the web checker: coming soon (docs/product.md, ADR 0028 proposal). Never a command. */
export const RENDERED_NOTE = "Coming soon: this rule needs a browser, which the site does not run yet.";

export function countStatuses(results: A11yResult[]): A11yCounts {
  const c: A11yCounts = { fail: 0, needs_review: 0, advice: 0, pass: 0, none: 0, not_checked: 0 };
  for (const r of results) c[r.status] += 1;
  return c;
}

export const AGENTS_LABEL = "Not proven to change agent success yet. See the benchmark.";

/** The fetchers an agent product sends when a person asks about a page: evaluated against the page path (A-R2). */
export const AGENT_FETCHERS = ["ChatGPT-User", "Claude-User", "Perplexity-User", "Google-Agent"];

export function tally(results: A11yResult[]): Tally {
  return { pass: results.filter((r) => r.status === "pass").length, total: results.length };
}

/** "Read 3 of 4 · Act 7 of 9 · Declare 1 of 5", exactly that shape, no weights. */
export function tallyLine(t: Record<AgentsSubgroup, Tally>): string {
  return `Read ${t.read.pass} of ${t.read.total} · Act ${t.act.pass} of ${t.act.total} · Declare ${t.declare.pass} of ${t.declare.total}`;
}

/** Rules sorted by their first criterion, so the People tab reads in WCAG order. */
export function sortByCriterion(results: A11yResult[]): A11yResult[] {
  return [...results].sort((a, b) => criterionOrder(a.criteria[0] ?? "9.9.9") - criterionOrder(b.criteria[0] ?? "9.9.9") || a.id.localeCompare(b.id));
}

/** The small per-page summary a site run keeps: counts and rule ids, never elements. */
export function summarizeA11y(report: A11yReport): A11yPageSummary {
  const ran = report.people.filter((r) => r.status !== "not_checked");
  return {
    fail: ran.filter((r) => r.status === "fail").length,
    needs_review: ran.filter((r) => r.status === "needs_review").length,
    advice: ran.filter((r) => r.status === "advice").length,
    failing: ran.filter((r) => r.status === "fail").map((r) => ({ id: r.id, count: r.count })),
    review: ran.filter((r) => r.status === "needs_review").map((r) => r.id),
    ...(report.agents
      ? { agents: { ...report.agents.tally, failing: [...report.agents.read, ...report.agents.act, ...report.agents.declare].filter((r) => r.status === "fail").map((r) => r.id) } }
      : {}),
  };
}

/** The line under a People heading: "2 failing · 1 needs review · 1 advice · 12 passed". */
export function countsLine(c: A11yCounts): string {
  const parts = [`${c.fail} failing`, c.needs_review ? `${c.needs_review} need${c.needs_review === 1 ? "s" : ""} review` : "", c.advice ? `${c.advice} advice` : "", `${c.pass} passed`].filter(Boolean);
  return parts.join(" · ");
}
