import { describe, expect, it } from "vitest";
import { article, breadcrumbs, dataset, validate, website, serialize, type JsonLd } from "@/lib/jsonld";
import { getAllPosts, toMeta } from "@/lib/posts";

describe("JSON-LD builders pass the validator (Google's required properties, read 2026-11-28)", () => {
  it("WebSite", () => {
    expect(validate(website())).toEqual([]);
  });

  it("Article for every post, with ISO dates and a Person author with a URL", () => {
    for (const p of getAllPosts()) {
      const doc = article(toMeta(p));
      expect(validate(doc), p.slug).toEqual([]);
      expect(doc.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect((doc.author as JsonLd[])[0].url).toMatch(/^https?:\/\//);
    }
  });

  it("BreadcrumbList", () => {
    expect(validate(breadcrumbs([{ name: "Home", path: "/" }, { name: "Posts", path: "/posts" }, { name: "Length" }]))).toEqual([]);
  });

  it("Dataset with CC BY 4.0, GEO Citation Lab as creator and one DataDownload per public file", () => {
    const doc = dataset();
    expect(validate(doc)).toEqual([]);
    expect(doc.license).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect((doc.creator as JsonLd).name).toBe("GEO Citation Lab");
    expect((doc.distribution as JsonLd[]).length).toBeGreaterThanOrEqual(15);
    expect((doc.variableMeasured as string[]).length).toBeGreaterThan(3);
  });
});

describe("the validator catches the mistakes the docs warn about", () => {
  it("wrong context, missing headline, bad date, author type", () => {
    const errors = validate({ "@context": "http://schema.org", "@type": "Article", datePublished: "28/11/2026", author: [{ "@type": "Thing", name: "x" }] });
    expect(errors).toContain("@context must be https://schema.org");
    expect(errors).toContain("Article.headline required");
    expect(errors).toContain("Article.datePublished must be ISO 8601");
    expect(errors).toContain("Article.author must be Person or Organization");
  });

  it("breadcrumb positions and item URLs", () => {
    const errors = validate({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home" },
        { "@type": "ListItem", position: 3, name: "Here" },
      ],
    });
    expect(errors).toContain("ListItem 1: item URL required except on the last");
    expect(errors).toContain("ListItem 2: position must be 2");
    expect(validate({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Only" }] })).toContain("BreadcrumbList needs at least two ListItems");
  });

  it("dataset required fields and download URLs", () => {
    const errors = validate({ "@context": "https://schema.org", "@type": "Dataset", name: "x", distribution: [{ "@type": "DataDownload", contentUrl: "/data/x.json" }] });
    expect(errors).toContain("Dataset.description required");
    expect(errors).toContain("DataDownload.contentUrl required");
  });

  it("refuses FAQPage, which Google no longer shows", () => {
    expect(validate({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [] })[0]).toMatch(/FAQPage is not used/);
  });

  it("serializes safely for a script body", () => {
    expect(serialize({ "@context": "https://schema.org", "@type": "WebSite", name: "</script><script>alert(1)</script>", url: "https://x.y" })).not.toContain("</script>");
  });
});
