/**
 * The accessibility tree preview: what a tree-reading agent (Claude in
 * Chrome's read_page, Playwright's aria snapshot) gets, as roles and names.
 * On the server it is an approximation from the markup (ADR 0025): no CSS
 * display or visibility from stylesheets, no nodes added by script, no names
 * from CSS content. Headings, landmarks and every interactive element are
 * listed; plain text is not, since agents filter for what they can act on.
 */
import { accessibleName } from "./accname";
import { attr, computedRole, isHiddenFromTree, isInteractive, LANDMARK_ROLES, tag } from "./aria";
import { allElements, selectorFor } from "./dom";
import type { A11yTree, A11yTreeNode } from "./types";

export const MAX_TREE_NODES = 300;

const STRUCTURAL = new Set(["heading", "img", "dialog", "alert", "status", "table", "figure"]);

function landmarkOf(el: Element): { role: string; name: string } | null {
  let cur: Element | null = el.parentElement;
  while (cur) {
    const role = computedRole(cur);
    if (role && LANDMARK_ROLES.has(role)) return { role, name: accessibleName(cur).name };
    cur = cur.parentElement;
  }
  return null;
}

/** How many landmarks (or dialogs) sit above the element: the indentation of the preview. */
function depthUnder(el: Element): number {
  let d = 0;
  let cur: Element | null = el.parentElement;
  while (cur && d < 6) {
    const role = computedRole(cur);
    if (role && (LANDMARK_ROLES.has(role) || role === "dialog")) d += 1;
    cur = cur.parentElement;
  }
  return d;
}

export function buildTree(root: ParentNode, kind: A11yTree["kind"] = "approximate"): A11yTree {
  const nodes: A11yTreeNode[] = [];
  let truncated = 0;
  let interactiveCount = 0;
  let unnamedCount = 0;
  for (const el of allElements(root)) {
    const t = tag(el);
    if (t === "script" || t === "style" || t === "noscript" || t === "template" || t === "head" || t === "meta" || t === "link" || t === "title") continue;
    if (isHiddenFromTree(el)) continue;
    const role = computedRole(el);
    const interactive = isInteractive(el);
    const landmark = role && LANDMARK_ROLES.has(role);
    if (!interactive && !landmark && !(role && STRUCTURAL.has(role))) continue;
    if (role === "img" && attr(el, "alt") === "") continue;
    const name = accessibleName(el).name;
    if (interactive) {
      interactiveCount += 1;
      if (!name) unnamedCount += 1;
    }
    if (nodes.length >= MAX_TREE_NODES) {
      truncated += 1;
      continue;
    }
    const lm = landmark ? null : landmarkOf(el);
    let label = role ?? (interactive ? "generic" : t);
    if (role === "heading") label = `heading level ${t.startsWith("h") && t.length === 2 ? t[1] : (attr(el, "aria-level") ?? "2")}`;
    nodes.push({
      role: label,
      name,
      selector: selectorFor(el),
      depth: depthUnder(el),
      interactive,
      landmark: lm ? (lm.name ? `${lm.role} "${lm.name}"` : lm.role) : null,
    });
  }
  return { kind, nodes, truncated, interactiveCount, unnamedCount };
}

/** One line per node, the way Playwright and Claude print it: `- link "Pricing"`. */
export function treeLines(tree: A11yTree): string[] {
  return tree.nodes.map((n) => `${"  ".repeat(n.depth)}- ${n.role}${n.name ? ` "${n.name}"` : ""}`);
}
