/** Shapes returned by /api/check. Shared by the route and the results page. */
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
}

export interface CheckResult {
  ok: true;
  mode: "url" | "draft";
  input: { url: string; finalUrl: string; question: string; industry: string };
  fetch: { status: number; elapsedMs: number; bytes: number; redirects: number; title: string; fresh: boolean };
  warnings: CheckWarning[];
  features: PageFeatures;
  derived: DerivedFeatures;
  signals: PageSignals;
  comparison: Comparison;
  cannotMeasure: string[];
}

export interface CheckFailure {
  ok: false;
  error: { code: string; message: string; status?: number };
}
