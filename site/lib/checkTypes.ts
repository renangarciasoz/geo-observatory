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
}

export interface CheckFailure {
  ok: false;
  error: { code: string; message: string; status?: number };
  /** For an HTTP failure, the status rule as evidence. */
  issues?: Issue[];
}

/** One page inside a site check. Summary only: never page text. */
export interface SitePageResult {
  url: string;
  ok: boolean;
  status: number | null;
  title: string;
  error: string | null;
  wordCount: number | null;
  /** Ids of the blocker rules that fired. */
  issues: Issue["id"][];
  /** Ids of the data-backed checks that failed. */
  failing: string[];
  checklistLine: string | null;
}

export interface SiteResult {
  ok: true;
  domain: string;
  checkedAt: string;
  elapsedMs: number;
  discovered: { source: "sitemap" | "links" | "none"; found: number; checked: number; skipped: number; cap: number };
  pages: SitePageResult[];
  /** Blocker id to the URLs it fired on. */
  byIssue: Record<string, string[]>;
  /** Check id to the URLs where it fails. */
  byCheck: Record<string, string[]>;
  /** robots.txt verdict for the site root, same rule as the page check. */
  robots: Issue | null;
  timedOut: boolean;
}
