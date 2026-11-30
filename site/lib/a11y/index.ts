/**
 * The accessibility report for a page (ADR 0024): the People rules over the
 * server HTML, the approximate accessibility tree, the Agents groups, the
 * criteria not checked and the automation caveat. Outside the readiness
 * score; nothing stored. Server only (linkedom); the browser imports
 * ./summary, ./rules and ./agents for metadata.
 */
import { parseHTML } from "linkedom";
import { runAgents, type AgentsInput } from "./agents";
import { NOT_CHECKED } from "./notChecked";
import { PEOPLE_RULES, RENDERED_RULES, runStaticRules } from "./rules";
import { CAVEAT_SOURCES, CAVEAT_TEXT, countStatuses, RENDERED_NOTE, sortByCriterion, summarizeA11y } from "./summary";
import { buildTree } from "./tree";
import type { A11yReport, A11yResult } from "./types";

/** What the Agents rules need beyond the HTML: the fetch facts. Omitted for a bare HTML report (tests, the tree tool). */
export type AgentsContext = Omit<AgentsInput, "doc" | "html" | "tree">;

export function a11yReport(html: string, agents?: AgentsContext): A11yReport {
  const { document } = parseHTML(html);
  const doc = document as unknown as Document;
  const people = sortByCriterion(runStaticRules(doc));
  const rendered: A11yResult[] = RENDERED_RULES.map((r) => ({ ...r, status: "not_checked", count: 0, items: [], note: RENDERED_NOTE }));
  const tree = buildTree(doc as unknown as ParentNode);
  return {
    people: [...people, ...rendered],
    counts: countStatuses(people),
    tree,
    notChecked: NOT_CHECKED,
    caveat: { text: CAVEAT_TEXT, sources: CAVEAT_SOURCES },
    ...(agents ? { agents: runAgents({ ...agents, doc, html, tree }) } : {}),
    checkedAt: new Date().toISOString(),
  };
}

export { PEOPLE_RULES, RENDERED_RULES, NOT_CHECKED, summarizeA11y, countStatuses };
export type { A11yReport, A11yResult, A11yPageSummary, A11yCounts } from "./types";
