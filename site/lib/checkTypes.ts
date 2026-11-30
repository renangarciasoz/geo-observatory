/** Shapes returned by /api/check and /api/site. Shared by the routes and the pages. */
import type { A11yPageSummary, A11yReport } from "./a11y/types";
import type { OverallScore, PageScores } from "./audits";
import type { Issue } from "./blockers";
import type { Checklist } from "./checklist";
import type { Comparison } from "./compare";
import type { DerivedFeatures, PageFeatures } from "./features";
import type { Score } from "./score";

export interface CheckWarning {
  code: "truncated" | "js_rendered" | "short" | "language" | "no_title" | "fallback_group" | "no_article" | "redirected" | "draft";
  message: string;
}

/** Cheap presence checks for the "not proven" block. Booleans only, never content. */
export interface PageSignals {
  json_ld: boolean;
  dated: boolean;
  author: boolean;
  js_rendered: boolean;
  /** /llms.txt answered 2xx on this host. Null when not checked (drafts). */
  llms_txt: boolean | null;
}

export interface CheckResult {
  ok: true;
  mode: "url" | "draft";
  checkedAt: string;
  input: { url: string; finalUrl: string; question: string; industry: string };
  fetch: { status: number; elapsedMs: number; bytes: number; redirects: number; title: string; fresh: boolean };
  warnings: CheckWarning[];
  /** The seven blocker rules, found or not. */
  issues: Issue[];
  checklist: Checklist;
  /** The AI answers category with its measured parts (ADR 0027; the shape ADR 0023 introduced). */
  score: Score;
  /** The overall readiness score and its four categories as audits (ADR 0027). Missing on results saved before it existed. */
  overall?: OverallScore;
  features: PageFeatures;
  derived: DerivedFeatures;
  signals: PageSignals;
  comparison: Comparison;
  cannotMeasure: string[];
  /** Accessibility for people (ADR 0024): outside the score, from the server HTML. Missing on results saved before it existed. */
  a11y?: A11yReport;
  /** Site run only (site=1): same-site links found on the page, for the browser to follow. Never stored. */
  links?: string[];
}

export interface CheckFailure {
  ok: false;
  error: { code: string; message: string; status?: number };
  /** For an HTTP failure, the status rule as evidence. */
  issues?: Issue[];
}

export interface SitePageMetrics {
  word_count: number;
  headings_per_1k: number | null;
  paragraph_count: number;
  list_count: number;
  link_count: number;
  image_count: number;
  /** The two formats with a measured effect, present or not. Older runs may lack them. */
  definition?: boolean;
  comparison?: boolean;
}

/** One page inside a site run. Summary only, small enough to keep hundreds in localStorage: never page text. */
export interface SitePageResult {
  url: string;
  finalUrl: string;
  checkedAt: string;
  ok: boolean;
  status: number | null;
  title: string;
  error: string | null;
  wordCount: number | null;
  /** The overall readiness score, 0 to 100; null when the page could not be fetched (counts as 0 for the site). Before ADR 0027 this held the AI answers score alone. */
  score: number | null;
  /** The four category scores (ADR 0027). Missing on runs saved before it existed. */
  scores?: PageScores;
  /** Content page, or a utility page (privacy, contact, index) kept out of the site score (lib/pageKinds.ts). */
  kind: "content" | "utility";
  /** Share of the question's words found in the title, 0 to 1, when a question was given. */
  titleMatch: number | null;
  /** The metrics the site overview compares with the top sources. Null when not fetched. */
  metrics: SitePageMetrics | null;
  /** Blocker rules that fired, with the fact each rests on. */
  issues: { id: Issue["id"]; severity: Issue["severity"]; evidence: string }[];
  /** Data-backed checks that failed, with the one-line reason. */
  failing: { id: string; note: string }[];
  checklistLine: string | null;
  /** People checks: counts and rule ids only (ADR 0024). Missing on runs saved before it existed. */
  a11y?: A11yPageSummary;
}

/** A whole run, as kept in the visitor's browser (ADR 0015). */
export interface SiteRun {
  version: 1;
  domain: string;
  industry: string;
  /** The URL the visitor typed, checked first and shown on top. */
  first: string | null;
  question: string;
  startedAt: string;
  updatedAt: string;
  status: "running" | "done" | "stopped" | "limit";
  source: SiteDiscovery["source"];
  /** URLs the sitemap listed. */
  sitemapCount: number;
  robots: Issue | null;
  llmsTxt: boolean | null;
  pages: SitePageResult[];
  /** Still to check, in order. Empty when done. */
  queue: string[];
}

/** What /api/site returns: the pages of a site, not their checks. The browser checks them one by one. */
export interface SiteDiscovery {
  ok: true;
  domain: string;
  source: "sitemap" | "links" | "none";
  /** Candidate URLs before filtering. */
  found: number;
  /** Same-site page URLs to check, in sitemap order, up to `cap`. */
  pages: string[];
  skipped: number;
  cap: number;
  /** robots.txt verdict for the site root, same rule as the page check. */
  robots: Issue | null;
  llmsTxt: boolean | null;
  elapsedMs: number;
}
