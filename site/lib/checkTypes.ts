/** Shapes returned by /api/check and /api/site. Shared by the routes and the pages. */
import type { Issue } from "./blockers";
import type { Checklist } from "./checklist";
import type { Comparison } from "./compare";
import type { DerivedFeatures, PageFeatures } from "./features";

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
  features: PageFeatures;
  derived: DerivedFeatures;
  signals: PageSignals;
  comparison: Comparison;
  cannotMeasure: string[];
  /** Site run only (site=1): same-site links found on the page, for the browser to follow. Never stored. */
  links?: string[];
}

export interface CheckFailure {
  ok: false;
  error: { code: string; message: string; status?: number };
  /** For an HTTP failure, the status rule as evidence. */
  issues?: Issue[];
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
  /** Blocker rules that fired, with the fact each rests on. */
  issues: { id: Issue["id"]; severity: Issue["severity"]; evidence: string }[];
  /** Data-backed checks that failed, with the one-line reason. */
  failing: { id: string; note: string }[];
  checklistLine: string | null;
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
