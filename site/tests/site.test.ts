import { describe, expect, it } from "vitest";
import { crawlCandidates, extractLinks, MAX_DISCOVERED, MAX_SITE_PAGES, parseSitemap, runPool, sameSite, selectPages } from "@/lib/site";

describe("site mode helpers", () => {
  it("keeps only followable same-site page links when crawling", () => {
    const links = ["https://a.com/x", "https://www.a.com/y#top", "https://a.com/y", "https://a.com/search?q=1", "https://a.com/f.pdf", "https://a.com/style.css", "https://b.com/z", "ftp://a.com/q", "nope"];
    // www.a.com/y and a.com/y are one page (pageKey), so the second is dropped.
    expect(crawlCandidates(links, "a.com")).toEqual(["https://a.com/x", "https://www.a.com/y"]);
    expect(MAX_SITE_PAGES).toBeGreaterThanOrEqual(1000);
  });

  it("parses a urlset and a sitemapindex", () => {
    const urlset = `<?xml version="1.0"?><urlset><url><loc>https://a.com/x</loc></url><url><loc> https://a.com/y?p=1&amp;q=2 </loc></url></urlset>`;
    expect(parseSitemap(urlset)).toEqual({ urls: ["https://a.com/x", "https://a.com/y?p=1&q=2"], sitemaps: [] });
    const index = `<sitemapindex><sitemap><loc>https://a.com/s1.xml</loc></sitemap><sitemap><loc>https://a.com/s2.xml</loc></sitemap></sitemapindex>`;
    expect(parseSitemap(index)).toEqual({ urls: [], sitemaps: ["https://a.com/s1.xml", "https://a.com/s2.xml"] });
  });

  it("extracts same-site links in order without duplicates", () => {
    const html = `<a href="/one">1</a><a href="https://www.a.com/two#frag">2</a><a href="/one">dup</a><a href="https://other.com/x">no</a><a href="mailto:x@a.com">m</a><a href="#top">t</a>`;
    expect(extractLinks(html, "https://a.com/")).toEqual(["https://a.com/one", "https://www.a.com/two"]);
  });

  it("has no page cap below the discovery limit", () => {
    const candidates = Array.from({ length: 300 }, (_, i) => `https://a.com/p${i}`);
    const { pages, skipped } = selectPages(candidates, "a.com");
    expect(pages).toHaveLength(300);
    expect(skipped).toBe(0);
    expect(MAX_DISCOVERED).toBeGreaterThanOrEqual(1000);
  });

  it("caps only at the discovery limit and counts the rest", () => {
    const candidates = Array.from({ length: 40 }, (_, i) => `https://a.com/p${i}`);
    const { pages, skipped } = selectPages(candidates, "a.com", 25);
    expect(pages).toHaveLength(25);
    expect(skipped).toBe(15);
  });

  it("drops other hosts, assets and duplicates, including trailing-slash and www variants", () => {
    const { pages, skipped } = selectPages(["https://a.com/x", "https://a.com/x#a", "https://a.com/x/", "https://www.a.com/x", "https://b.com/y", "https://a.com/f.pdf", "https://www.a.com/z"], "a.com");
    expect(pages).toEqual(["https://a.com/x", "https://www.a.com/z"]);
    expect(skipped).toBe(0);
    expect(sameSite("www.A.com", "a.com")).toBe(true);
  });

  it("runs at most the given number of workers and stops when asked", async () => {
    let inFlight = 0;
    let peak = 0;
    const items = [1, 2, 3, 4, 5, 6];
    const results = await runPool(items, 3, async (n) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return n * 2;
    });
    expect(results).toEqual([2, 4, 6, 8, 10, 12]);
    expect(peak).toBeLessThanOrEqual(3);

    let stop = false;
    const partial = await runPool(
      items,
      1,
      async (n) => {
        if (n === 2) stop = true;
        return n;
      },
      () => stop,
    );
    expect(partial).toEqual([1, 2]);
  });
});
