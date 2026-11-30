/**
 * The accessibility tree previews of the site's own pages, shown in the
 * explainer posts. Generated, never typed: `npm run trees -- <base>` runs the
 * checker on each page and writes content/trees.json (scripts/tree-previews.mjs).
 * When a page's tree changes between runs, the previous one is kept as
 * "before", so a post can show what a fix changed. Server only.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { A11yTree, A11yTreeNode } from "./a11y/types";

export interface TreeSnapshot {
  /** The route, "/" or "/posts". */
  page: string;
  /** Where it was generated from. */
  source: string;
  generatedAt: string;
  tree: Pick<A11yTree, "kind" | "interactiveCount" | "unnamedCount" | "truncated"> & { nodes: Omit<A11yTreeNode, "selector" | "landmark">[] };
  /** The previous snapshot of the same page, kept when the tree changed. */
  before?: Omit<TreeSnapshot, "before">;
}

export interface TreesFile {
  version: 1;
  generatedAt: string;
  source: string;
  pages: TreeSnapshot[];
}

export const TREES_PATH = path.join(process.cwd(), "content", "trees.json");

/** Every route the explainers show; the script generates exactly these. */
export const TREE_PAGES = ["/", "/posts", "/posts/length", "/site", "/glossary"];

export function loadTrees(): TreesFile | null {
  if (!existsSync(TREES_PATH)) return null;
  try {
    const parsed = JSON.parse(readFileSync(TREES_PATH, "utf8")) as TreesFile;
    return parsed && parsed.version === 1 && Array.isArray(parsed.pages) ? parsed : null;
  } catch {
    return null;
  }
}

export function treeFor(page: string): TreeSnapshot | null {
  return loadTrees()?.pages.find((p) => p.page === page) ?? null;
}
