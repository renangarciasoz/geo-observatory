/**
 * Shapes of the accessibility results (ADR 0024). Separate from the GEO
 * checks and from the readiness score; every rule carries a tag, its
 * criteria, a source and the date it was checked.
 */
import type { Criterion } from "./criteria";

/** STANDARD: from WCAG, ARIA or a vendor page. EXPERIMENT: nobody has measured it; the UI says "not proven". */
export type A11yTag = "STANDARD" | "EXPERIMENT";

/**
 * fail: decidable from the markup, and it failed.
 * needs_review: a heuristic or partial automation; a person should look.
 * advice: documented best practice WCAG does not fail a page for (axe "best-practice").
 */
export type A11ySeverity = "fail" | "needs_review" | "advice";

export type A11yGroup = "people" | "agents";

export interface A11ySource {
  label: string;
  url: string;
  /** ISO date the source was checked. */
  checked: string;
}

export interface A11yItem {
  /** A short CSS-like path to the element. */
  selector: string;
  /** The element's start tag, shortened. */
  snippet: string;
  /** What was wrong with this one, when it differs from the rule's title. */
  note?: string;
  /** When a rule mixes outcomes (a missing alt fails, a suspicious one needs review). Defaults to the rule's severity. */
  severity?: A11ySeverity;
}

export interface A11yRuleMeta {
  id: string;
  group: A11yGroup;
  /** Plain words, no code in it: the reader-facing title. */
  title: string;
  /** What the rule looks at, one sentence. */
  what: string;
  severity: A11ySeverity;
  tag: A11yTag;
  /** WCAG criteria ids ("4.1.2"). Empty for EXPERIMENT rules with no criterion. */
  criteria: string[];
  fix: string;
  source: A11ySource;
  /** Static rules run on the server HTML; rendered ones need a browser (ADR 0025). */
  runs: "static" | "rendered";
}

export type A11yStatus = "pass" | "fail" | "needs_review" | "advice" | "not_checked";

export interface A11yResult extends A11yRuleMeta {
  status: A11yStatus;
  /** Total elements affected; `items` holds the first few. */
  count: number;
  items: A11yItem[];
  /** One line when nothing was found or when the rule could not run. */
  note: string;
}

export interface A11yTreeNode {
  role: string;
  name: string;
  selector: string;
  /** Depth under the nearest landmark, for indentation only. */
  depth: number;
  /** A control the agent can act on. */
  interactive: boolean;
  /** The landmark this node sits in, by role and name. */
  landmark: string | null;
}

export interface A11yTree {
  /** "approximate" on the server (markup only, ADR 0025), "computed" from a browser. */
  kind: "approximate" | "computed";
  nodes: A11yTreeNode[];
  /** Nodes left out past the cap. */
  truncated: number;
  interactiveCount: number;
  /** Interactive nodes with an empty name. */
  unnamedCount: number;
}

export interface A11yCounts {
  fail: number;
  needs_review: number;
  advice: number;
  pass: number;
  not_checked: number;
}

export interface NotCheckedItem {
  criterion: Criterion;
  why: string;
}

export interface A11yReport {
  /** The People rules, in document order of their first criterion. */
  people: A11yResult[];
  counts: A11yCounts;
  tree: A11yTree;
  /** Criteria the rules do not cover, with the reason, for "What this doesn't check". */
  notChecked: NotCheckedItem[];
  /** The two sourced figures about automation, quoted next to every result. */
  caveat: { text: string; sources: A11ySource[] };
  checkedAt: string;
}

/** The small summary a site run keeps per page (never items or snippets). */
export interface A11yPageSummary {
  fail: number;
  needs_review: number;
  advice: number;
  /** Rule ids with status fail, and the count of elements for each. */
  failing: { id: string; count: number }[];
  /** Rule ids with status needs_review. */
  review: string[];
}
