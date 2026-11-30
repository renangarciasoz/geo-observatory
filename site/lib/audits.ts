/**
 * The readiness score as one list of audits (ADR 0027, docs/product.md): four
 * categories, each 0 to 100, and an overall score that combines them with the
 * weights in lib/weights.ts. Every audit carries an evidence badge (Measured,
 * Standard, Not proven), its weight, and the points it costs. 100 overall
 * means every scored audit passes, the not proven ones included.
 *
 * Browser-safe: no DOM library, so the site overview and the results page can
 * recompute from a saved result. The inputs are what /api/check already
 * computes: the blocker rules, the features and the accessibility report.
 */
import type { A11yReport, A11yResult, AgentsSubgroup } from "./a11y/types";
import type { Issue } from "./blockers";
import type { FormatKey } from "./features";
import { computeScore, type Score } from "./score";
import { AGENT_WEIGHTS, CATEGORIES, CRAWL_WEIGHTS, PEOPLE_WEIGHTS, SCORE_LABEL, type AuditSource, type CategoryId, type Evidence } from "./weights";

/**
 * pass and fail are scored. needs_review and advice need a person and are
 * listed, not scored (as Lighthouse leaves manual audits out). not_applicable
 * is a utility page's AI answers audit; coming_soon is a rendered rule the web
 * checker cannot run yet (ADR 0025).
 */
export type AuditStatus = "pass" | "fail" | "needs_review" | "advice" | "not_applicable" | "coming_soon";

export interface Audit {
  id: string;
  category: CategoryId;
  title: string;
  evidence: Evidence;
  status: AuditStatus;
  /** 0 to 1 for a scored audit; partial credit is possible for length. */
  credit: number;
  /** The audit's weight inside its category: a measured effect in percentile points, or an editorial weight. */
  weight: number;
  /** Points of the category's 100, and how many were earned. */
  max: number;
  earned: number;
  /** What was found, one line. */
  detail: string;
  /** Up to five elements or facts behind the detail. */
  items: { selector: string; snippet: string; note?: string }[];
  fix: string;
  source: AuditSource | null;
  /** Where the audit sits in the Agents report, for the detail tabs. */
  subgroup?: AgentsSubgroup;
}

export interface CategoryScore {
  id: CategoryId;
  label: string;
  /** Share of the overall score. */
  weight: number;
  /** Null when no audit applies (AI answers on a utility page). */
  score: number | null;
  audits: Audit[];
  /** Why the score is 0 regardless of the audits, when a blocker gates it. */
  gatedBy: string | null;
}

export interface OverallScore {
  value: number;
  /** Every scored audit passes, the not proven ones included. */
  perfect: boolean;
  categories: CategoryScore[];
  /** "Readiness score. Not a chance of being cited." */
  label: string;
  /** The AI answers category in its older shape, for the parts list and the history. */
  ai: Score;
}

/** The small per-page record a site run keeps. */
export interface PageScores {
  overall: number;
  ai: number | null;
  crawl: number;
  people: number | null;
  agents: number | null;
}

export interface AuditInput {
  wordCount: number;
  formats: Partial<Record<FormatKey, boolean>>;
  issues: Issue[];
  a11y?: A11yReport | null;
  /** Utility pages are not asked for length or formats (lib/pageKinds.ts). */
  kind: "content" | "utility";
}

const SCORED: AuditStatus[] = ["pass", "fail"];

function points(audits: Audit[]): Audit[] {
  const scored = audits.filter((a) => SCORED.includes(a.status));
  const total = scored.reduce((s, a) => s + a.weight, 0);
  return audits.map((a) => {
    if (!SCORED.includes(a.status) || total === 0) return { ...a, max: 0, earned: 0 };
    const max = (100 * a.weight) / total;
    return { ...a, max, earned: max * a.credit };
  });
}

function categoryValue(audits: Audit[]): number | null {
  const scored = audits.filter((a) => SCORED.includes(a.status));
  if (!scored.length) return null;
  return Math.min(100, Math.max(0, Math.round(scored.reduce((s, a) => s + a.earned, 0))));
}

function aiAudits(input: AuditInput, ai: Score): Audit[] {
  if (input.kind === "utility") {
    return ai.parts.map((p) => ({
      id: p.id,
      category: "ai" as const,
      title: p.label,
      evidence: "measured" as const,
      status: "not_applicable" as const,
      credit: 0,
      weight: p.weight,
      max: 0,
      earned: 0,
      detail: "A utility page (privacy, contact, index) is not asked for length or formats.",
      items: [],
      fix: "",
      source: p.id === "length" ? LENGTH_SOURCE : FORMAT_SOURCE,
    }));
  }
  return ai.parts.map((p) => ({
    id: p.id,
    category: "ai" as const,
    title: p.label,
    evidence: "measured" as const,
    status: p.credit >= 0.995 ? ("pass" as const) : ("fail" as const),
    credit: p.credit,
    weight: p.weight,
    max: 0,
    earned: 0,
    detail: p.evidence,
    items: [],
    fix: p.id === "length" ? "Add substance until the page sits where the curve flattens; words past that earn nothing." : p.id === "definition" ? "Open with a one-paragraph definition of the subject." : "Compare the subject with an alternative in the text (\"compared to\", \"versus\").",
    source: p.id === "length" ? LENGTH_SOURCE : FORMAT_SOURCE,
  }));
}

const LENGTH_SOURCE: AuditSource = { label: "The length curve: median influence percentile per length band, this site's own data", url: "/posts/length", checked: "2026-11-28" };
const FORMAT_SOURCE: AuditSource = { label: "The format effects model: linear model coefficients, this site's own data", url: "/posts/formats", checked: "2026-11-28" };

function crawlAudits(issues: Issue[]): Audit[] {
  return issues.map((i) => {
    const w = CRAWL_WEIGHTS[i.id];
    return {
      id: i.id,
      category: "crawl" as const,
      title: i.title,
      evidence: "standard" as const,
      status: i.found ? ("fail" as const) : ("pass" as const),
      credit: i.found ? 0 : 1,
      weight: w.weight,
      max: 0,
      earned: 0,
      detail: i.found ? i.evidence || i.fix : i.fix,
      items: i.found && i.evidence ? [{ selector: i.severity === "blocker" ? "blocker" : "warning", snippet: i.evidence }] : [],
      fix: i.found ? i.fix : "",
      source: w.source,
    };
  });
}

function a11yStatus(r: A11yResult, declare: boolean): AuditStatus {
  switch (r.status) {
    case "pass":
      return "pass";
    case "fail":
      return "fail";
    case "needs_review":
      return "needs_review";
    case "advice":
      return "advice";
    case "none":
      // Nothing found. For a People rule that is a pass (no image without alt); for a Declare rule it means nothing is declared, which costs its small weight (ADR 0027).
      return declare ? "fail" : "pass";
    case "not_checked":
    default:
      return "coming_soon";
  }
}

function a11yAudit(r: A11yResult, category: CategoryId, weight: number, evidence: Evidence, declare = false): Audit {
  const status = a11yStatus(r, declare);
  return {
    id: r.id,
    category,
    title: r.title,
    evidence,
    status,
    credit: status === "pass" ? 1 : 0,
    weight,
    max: 0,
    earned: 0,
    detail: r.status === "fail" ? `${r.count} ${r.count === 1 ? "element" : "elements"} affected.` : r.note || r.what,
    items: r.items.slice(0, 5).map((it) => ({ selector: it.selector, snippet: it.snippet, note: it.note })),
    fix: status === "fail" || status === "needs_review" ? r.fix : "",
    source: { label: r.source.label, url: r.source.url, checked: r.source.checked },
    ...(r.subgroup ? { subgroup: r.subgroup } : {}),
  };
}

function peopleAudits(report: A11yReport | null | undefined): Audit[] {
  if (!report) return [];
  return report.people.map((r) => a11yAudit(r, "people", PEOPLE_WEIGHTS[r.id]?.weight ?? 3, "standard"));
}

function agentAudits(report: A11yReport | null | undefined): Audit[] {
  if (!report?.agents) return [];
  const out: Audit[] = [];
  for (const r of report.agents.read) out.push(a11yAudit(r, "agents", AGENT_WEIGHTS[r.id]?.weight ?? 1, "standard"));
  for (const r of report.agents.act) out.push(a11yAudit(r, "agents", AGENT_WEIGHTS[r.id]?.weight ?? 1, r.tag === "EXPERIMENT" ? "not_proven" : "standard"));
  for (const r of report.agents.declare) out.push(a11yAudit(r, "agents", AGENT_WEIGHTS[r.id]?.weight ?? 1, "not_proven", true));
  return out;
}

/** The overall score and its four categories. */
export function computeAudits(input: AuditInput): OverallScore {
  const ai = computeScore({ wordCount: input.wordCount, formats: input.formats, issues: input.issues });
  const blocker = input.issues.find((i) => i.found && i.severity === "blocker") ?? null;
  const lists: Record<CategoryId, Audit[]> = {
    ai: points(aiAudits(input, ai)),
    crawl: points(crawlAudits(input.issues)),
    people: points(peopleAudits(input.a11y)),
    agents: points(agentAudits(input.a11y)),
  };
  const categories: CategoryScore[] = CATEGORIES.map((c) => {
    const audits = lists[c.id];
    let score = categoryValue(audits);
    let gatedBy: string | null = null;
    if (blocker && (c.id === "crawl" || c.id === "ai") && score !== null) {
      score = 0;
      gatedBy = blocker.title;
    }
    return { id: c.id, label: c.label, weight: c.weight, score, audits, gatedBy };
  });
  const applicable = categories.filter((c) => c.score !== null);
  const weightSum = applicable.reduce((s, c) => s + c.weight, 0);
  const value = weightSum ? Math.round(applicable.reduce((s, c) => s + c.weight * (c.score as number), 0) / weightSum) : 0;
  const perfect = value === 100 && categories.every((c) => c.audits.every((a) => a.status !== "fail"));
  return { value, perfect, categories, label: SCORE_LABEL, ai };
}

export function pageScores(o: OverallScore): PageScores {
  const of = (id: CategoryId) => o.categories.find((c) => c.id === id)?.score ?? null;
  return { overall: o.value, ai: of("ai"), crawl: of("crawl") ?? 0, people: of("people"), agents: of("agents") };
}

/** Failing audits across every category, most points lost first: the "what to fix" list. */
export function topFixes(o: OverallScore, limit = 3): (Audit & { categoryLabel: string; lost: number; overallLost: number })[] {
  const out: (Audit & { categoryLabel: string; lost: number; overallLost: number })[] = [];
  const weightSum = o.categories.filter((c) => c.score !== null).reduce((s, c) => s + c.weight, 0) || 1;
  for (const c of o.categories) {
    for (const a of c.audits) {
      if (a.status !== "fail") continue;
      const lost = a.max - a.earned;
      out.push({ ...a, categoryLabel: c.label, lost, overallLost: (lost * c.weight) / weightSum });
    }
  }
  return out.sort((a, b) => b.overallLost - a.overallLost || b.lost - a.lost).slice(0, limit);
}
