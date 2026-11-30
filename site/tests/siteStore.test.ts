import { beforeEach, describe, expect, it } from "vitest";
import type { SitePageResult, SiteRun } from "@/lib/checkTypes";
import { clearSiteRun, dominantBand, formatCounts, loadSiteRun, MAX_SITES, pagesByBand, questionSummary, saveSiteRun, scoreBuckets, siteCategoryScores, siteKey, siteLine, siteRanges, siteScore, statusBuckets, summarize, useSiteStorage } from "@/lib/siteStore";

class FakeStorage {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  key(i: number) {
    return Array.from(this.map.keys())[i] ?? null;
  }
  get length() {
    return this.map.size;
  }
}

function page(url: string, extra: Partial<SitePageResult> = {}): SitePageResult {
  const wordCount = extra.wordCount === undefined ? 500 : extra.wordCount;
  const metrics = wordCount === null ? null : { word_count: wordCount, headings_per_1k: 8, paragraph_count: 10, list_count: 1, link_count: 12, image_count: 2, definition: true, comparison: false };
  return { url, finalUrl: url, checkedAt: "2026-11-28T00:00:00Z", ok: true, status: 200, title: "t", error: null, wordCount: 500, score: 50, kind: "content", titleMatch: null, metrics, issues: [], failing: [], checklistLine: "", ...extra };
}

function run(domain: string, pages: SitePageResult[] = [], updatedAt = "2026-11-28T00:00:00Z", question = ""): SiteRun {
  return { version: 1, domain, industry: "all", first: null, question, startedAt: updatedAt, updatedAt, status: "done", source: "sitemap", sitemapCount: pages.length, robots: null, llmsTxt: null, pages, queue: [] };
}

describe("site store", () => {
  let storage: FakeStorage;
  beforeEach(() => {
    storage = new FakeStorage();
    useSiteStorage(storage);
  });

  it("files a run under its host, www stripped, and finds it by URL or domain", () => {
    saveSiteRun(run("www.Example.com", [page("https://www.example.com/a")]));
    expect(siteKey("https://www.example.com/page?x=1")).toBe("example.com");
    expect(loadSiteRun("example.com")?.pages).toHaveLength(1);
    expect(loadSiteRun("https://www.example.com/other")?.pages).toHaveLength(1);
    clearSiteRun("EXAMPLE.com");
    expect(loadSiteRun("example.com")).toBeNull();
  });

  it("keeps at most MAX_SITES hosts, dropping the oldest", () => {
    for (let i = 0; i < MAX_SITES; i += 1) saveSiteRun(run(`s${i}.com`, [], `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`));
    saveSiteRun(run("new.com", [], "2026-12-01T00:00:00Z"));
    expect(loadSiteRun("s0.com")).toBeNull();
    expect(loadSiteRun("s1.com")).not.toBeNull();
    expect(loadSiteRun("new.com")).not.toBeNull();
  });

  it("ignores broken or foreign entries", () => {
    storage.setItem("geo-observatory:site:v1:bad.com", "{not json");
    storage.setItem("geo-observatory:site:v1:old.com", JSON.stringify({ version: 0, pages: [] }));
    expect(loadSiteRun("bad.com")).toBeNull();
    expect(loadSiteRun("old.com")).toBeNull();
  });

  it("works without any storage", () => {
    useSiteStorage({ getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); }, key: () => null, length: 0 });
    expect(() => saveSiteRun(run("x.com"))).not.toThrow();
    expect(loadSiteRun("x.com")).toBeNull();
  });

  it("summarizes a run as counts, never a score", () => {
    const r = run("a.com", [
      page("https://a.com/"),
      page("https://a.com/b", { issues: [{ id: "noindex", severity: "blocker", evidence: "meta robots" }] }),
      page("https://a.com/c", { issues: [{ id: "canonical", severity: "warning", evidence: "other url" }], failing: [{ id: "length", note: "short" }] }),
      page("https://a.com/d", { ok: false, status: 500, error: "http_error" }),
    ]);
    expect(summarize(r)).toEqual({ checked: 4, fetched: 3, content: 3, utility: 0, withBlockers: 2, withWarnings: 1, passingAll: 2 });
    expect(siteLine(r)).toBe("Blockers: 2 of 4 pages affected · Data-backed checks: 2 of 3 content pages pass all");
    expect(siteLine(run("b.com"))).toBe("No pages checked yet");
  });

  it("buckets every page into one status, worst first, for the overview bar", () => {
    const r = run("a.com", [
      page("https://a.com/"),
      page("https://a.com/b", { issues: [{ id: "noindex", severity: "blocker", evidence: "meta robots" }], failing: [{ id: "length", note: "short" }] }),
      page("https://a.com/c", { issues: [{ id: "canonical", severity: "warning", evidence: "other url" }], failing: [{ id: "length", note: "short" }] }),
      page("https://a.com/d", { failing: [{ id: "definition", note: "missing" }] }),
      page("https://a.com/e", { ok: false, status: 500, error: "http_error", wordCount: null }),
    ]);
    expect(statusBuckets(r)).toEqual({ clean: 1, checks: 1, warnings: 1, blockers: 1, unfetched: 1 });
  });

  it("site score is the mean of every page's overall score with unfetched pages as 0; category means skip pages where the category does not apply (ADR 0027)", () => {
    expect(siteScore(run("a.com"))).toBeNull();
    const r = run("a.com", [
      page("https://a.com/", { score: 90, scores: { overall: 90, ai: 100, crawl: 100, people: 80, agents: 60 } }),
      page("https://a.com/b", { score: 30, scores: { overall: 30, ai: 20, crawl: 50, people: 40, agents: 20 } }),
      page("https://a.com/c", { ok: false, status: 500, error: "x", wordCount: null, score: null }),
      page("https://a.com/privacy", { score: 60, kind: "utility", scores: { overall: 60, ai: null, crawl: 100, people: 40, agents: 40 }, failing: [{ id: "comparison", note: "missing" }] }),
    ]);
    expect(siteScore(r)).toBe(45); // (90 + 30 + 0 + 60) / 4
    const cats = siteCategoryScores(r);
    expect(cats.ai).toBe(40); // (100 + 20 + 0) / 3: the utility page has no AI answers score, the unfetched content page counts 0
    expect(cats.crawl).toBe(63); // (100 + 50 + 0 + 100) / 4
    expect(cats.people).toBe(40);
    expect(cats.agents).toBe(30);
    expect(scoreBuckets(r).map((b) => b.pages)).toEqual([1, 1, 0, 1, 1]);
    expect(summarize(r).utility).toBe(1);
    expect(summarize(r).content).toBe(2);
    expect(siteLine(r)).toBe("Blockers: 1 of 4 pages affected · Data-backed checks: 2 of 2 content pages pass all");
  });

  it("summarizes the typed question with the dataset's type and the best title matches", () => {
    const r = run(
      "a.com",
      [
        page("https://a.com/loans", { title: "How to get a loan", titleMatch: 0.75, score: 80 }),
        page("https://a.com/x", { title: "Rates", titleMatch: 0, score: 60 }),
        page("https://a.com/contact", { title: "Contact loan desk", titleMatch: 0.25, kind: "utility" }),
      ],
      "2026-11-28T00:00:00Z",
      "How do I get a loan?",
    );
    const q = questionSummary(r)!;
    expect(q.type).toBe("how_to");
    expect(q.medianInfluence?.value).toBeGreaterThan(0);
    expect(q.sourcesPerAnswer.map((p) => p.platform).sort()).toEqual(["chatgpt", "google", "perplexity"]);
    expect(q.matches.map((m) => m.url)).toEqual(["https://a.com/loans"]); // the utility page is not offered
    expect(q.unmatched).toBe(1);
    expect(questionSummary(run("a.com", [], undefined, "  "))).toBeNull();
  });

  it("compares the site's medians with the top sources of its most common band", () => {
    const r = run("a.com", [page("https://a.com/", { wordCount: 1200 }), page("https://a.com/b", { wordCount: 1500 }), page("https://a.com/c", { wordCount: 300 })]);
    expect(dominantBand(r)).toBe("1k-2k");
    const ranges = siteRanges({ pages: r.pages, industry: "all" });
    expect(ranges.length).toBeGreaterThan(3);
    const words = ranges.find((x) => x.key === "word_count")!;
    expect(words.value).toBe(1200);
    expect(words.measured).toBe(true);
    expect(ranges.find((x) => x.key === "headings_per_1k")!.measured).toBe(false);
    expect(words.top.p25).toBeLessThanOrEqual(words.top.p50);
    expect(siteRanges({ pages: [], industry: "all" })).toEqual([]);
    expect(formatCounts(r)).toEqual({ pages: 3, definition: 3, comparison: 0 });
    expect(formatCounts(run("b.com", [page("https://b.com/", { metrics: { word_count: 500, headings_per_1k: 1, paragraph_count: 1, list_count: 0, link_count: 0, image_count: 0 } })]))).toBeNull();
  });

  it("counts fetched pages per length band with the length-check failures", () => {
    const r = run("a.com", [
      page("https://a.com/", { wordCount: 50, failing: [{ id: "length", note: "short" }] }),
      page("https://a.com/b", { wordCount: 80 }),
      page("https://a.com/c", { wordCount: 1500 }),
      page("https://a.com/d", { ok: false, status: 500, error: "x", wordCount: null }),
    ]);
    const bands = pagesByBand(r);
    expect(bands.map((b) => b.band)).toEqual(["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"]);
    expect(bands[0]).toEqual({ band: "<100", pages: 2, failingLength: 1 });
    expect(bands[3]).toEqual({ band: "1k-2k", pages: 1, failingLength: 0 });
    expect(bands.reduce((a, b) => a + b.pages, 0)).toBe(3);
  });
});
