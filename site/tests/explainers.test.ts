import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getAllPosts } from "@/lib/posts";
import { loadTrees, TREE_PAGES, TREES_PATH } from "@/lib/trees";

const explainers = getAllPosts().filter((p) => p.kind === "explainer");
const DAY = 24 * 60 * 60 * 1000;

describe("explainer posts (phase 4)", () => {
  it("exist, two of them since the merge of 2026-11-30, labelled as explainers and never as findings", () => {
    expect(explainers.map((p) => p.slug).sort()).toEqual(["how-agents-read-your-site", "webmcp-and-declaring-actions"]);
    for (const p of explainers) {
      expect(p.kind).toBe("explainer");
      expect(p.data).toEqual([]);
      expect(p.tags).toContain("explainer");
    }
  });

  it("never read a dataset number as if it were evidence about agents", () => {
    for (const p of explainers) {
      expect(p.body, `${p.slug} uses a data component`).not.toMatch(/<(Val|CI|Pct|Chart)\b/);
    }
  });

  it("links every outside claim to a source with a checked date at most 30 days before the post", () => {
    for (const p of explainers) {
      const urls = new Set(Array.from(p.body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g), (m) => m[1]));
      expect(urls.size, `${p.slug} links no sources`).toBeGreaterThan(3);
      const listed = new Map(p.sources.map((s) => [s.url, s.accessed]));
      for (const u of urls) expect(listed.has(u), `${p.slug} links ${u} without listing it in sources`).toBe(true);
      for (const s of p.sources) {
        const age = (Date.parse(p.updated) - Date.parse(s.accessed)) / DAY;
        expect(age, `${p.slug}: ${s.url} was checked ${Math.round(age)} days before the post; re-verify it`).toBeLessThanOrEqual(30);
        expect(age).toBeGreaterThanOrEqual(0);
      }
      expect(p.body).toContain("<Outside>");
      expect(p.body).toMatch(/checked \d{4}-\d{2}-\d{2}/);
    }
  });

  it("shows at least one tree preview generated from this site's own pages, never a typed one", () => {
    for (const p of explainers) {
      const pages = Array.from(p.body.matchAll(/<OwnTree\s+page="([^"]+)"/g), (m) => m[1]);
      expect(pages.length, `${p.slug} shows no tree preview`).toBeGreaterThan(0);
      for (const page of pages) expect(TREE_PAGES, `${p.slug} previews ${page}, which the tree script does not generate`).toContain(page);
      // A tree typed into a post would look like the generated one; the only tree lines allowed are inside the component.
      expect(p.body, `${p.slug} contains a hand-typed tree line`).not.toMatch(/^\s*- (link|button|textbox|heading|navigation|main) /m);
    }
  });

  it("make no claim that agent readiness improves anything", () => {
    for (const p of explainers) {
      // Outside boxes quote others; a quoted phrase ("agent-ready") is a phrase named, not a claim made.
      const own = p.body.replace(/<Outside>[\s\S]*?<\/Outside>/g, "");
      const prose = own.replace(/"[^"\n]*"/g, "");
      expect(prose, `${p.slug}`).not.toMatch(/agent-ready|will be cited|improves? (your )?(ranking|citations|visibility)|guarantees?/i);
      expect(own, `${p.slug} never says "not proven"`).toMatch(/not proven/i);
    }
  });

  it("stay plain: no em dashes", () => {
    for (const p of explainers) expect(p.body).not.toContain("—");
  });

  it("carry the substance a scored content page needs: past the plateau band, a definition and a comparison, without padding", () => {
    for (const p of explainers) {
      expect(p.words, `${p.slug} has ${p.words} words`).toBeGreaterThanOrEqual(2000);
      expect(p.body, `${p.slug} has no comparison in the dataset's words`).toMatch(/compared (to|with)|versus/i);
      expect(p.body, `${p.slug} has no comparison table`).toMatch(/^\| /m);
    }
  });
});

describe("tree previews (content/trees.json)", () => {
  it("when generated, cover every page the explainers show and carry a source and a date", () => {
    if (!existsSync(TREES_PATH)) {
      console.warn("content/trees.json is not generated yet: run `npm run trees -- http://localhost:3000` against a running copy (ALLOW_LOCAL_TARGETS=1 npm start).");
      return;
    }
    const trees = loadTrees();
    expect(trees).not.toBeNull();
    for (const page of TREE_PAGES) {
      const snap = trees!.pages.find((p) => p.page === page);
      expect(snap, `no tree for ${page}`).toBeDefined();
      expect(snap!.source).toMatch(/^https?:\/\//);
      expect(snap!.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(snap!.tree.kind).toBe("approximate");
      expect(snap!.tree.nodes.length).toBeGreaterThan(0);
      for (const n of snap!.tree.nodes) expect(Object.keys(n).sort()).toEqual(["depth", "interactive", "name", "role"]);
    }
    expect(JSON.stringify(trees)).not.toContain("selector");
  });
});
