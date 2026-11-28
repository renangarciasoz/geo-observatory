/** Shapes returned by /api/check. Shared by the route and the results page. */
import type { Comparison } from "./compare";
import type { DerivedFeatures, PageFeatures } from "./features";

export interface CheckWarning {
  code: "truncated" | "js_rendered" | "short" | "language" | "no_title" | "fallback_group" | "no_article" | "redirected";
  message: string;
}

export interface CheckResult {
  ok: true;
  input: { url: string; finalUrl: string; question: string; industry: string };
  fetch: { status: number; elapsedMs: number; bytes: number; redirects: number; title: string };
  warnings: CheckWarning[];
  features: PageFeatures;
  derived: DerivedFeatures;
  comparison: Comparison;
  cannotMeasure: string[];
}

export interface CheckFailure {
  ok: false;
  error: { code: string; message: string; status?: number };
}
