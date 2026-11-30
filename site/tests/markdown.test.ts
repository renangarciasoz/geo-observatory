import { describe, expect, it } from "vitest";
import { llmsShape } from "@/lib/a11y/agents";
import { checkAction, validate, webPage, website } from "@/lib/jsonld";
import { llmsIndex } from "@/lib/llms";
import { pageMarkdown } from "@/lib/markdown";
import { openapiDocument } from "@/lib/openapi";
import { getAllPosts, toMeta } from "@/lib/posts";
import { markdownPath } from "@/lib/siteMeta";

describe("markdown twins (the llms.txt convention)", () => {
  it("convert the article's headings, paragraphs, lists, links, tables and code, and skip navigation, forms and scripts", () => {
    const html = `<html><body><nav><a href="/">Home</a></nav><main><article>
      <h1>Page length</h1><p>Pages of <strong>2,000</strong> words <em>plateau</em>. See <a href="/posts/formats">formats</a> and <a href="#top">top</a>.</p>
      <ul><li>one</li><li>two<ul><li>nested</li></ul></li></ul>
      <figure><table><tr><th>Band</th><th>Pages</th></tr><tr><td>&lt;100</td><td>1,616</td></tr></table><figcaption>A caption.</figcaption></figure>
      <pre>code  here</pre><form><input name="url"></form><script>alert(1)</script><svg><text>x</text></svg>
      <p>Words: <time datetime="2026-11-30">30 November</time>.</p>
    </article></main></body></html>`;
    const md = pageMarkdown(html, "https://www.geo-observatory.com/posts/length");
    expect(md).toContain("# Page length\n\n");
    expect(md).toContain("Pages of **2,000** words *plateau*. See [formats](https://www.geo-observatory.com/posts/formats) and top.");
    expect(md).toContain("- one\n- two\n  - nested\n");
    expect(md).toContain("| Band | Pages |\n| --- | --- |\n| <100 | 1,616 |");
    expect(md).toContain("A caption.");
    expect(md).toContain("```\ncode  here\n```");
    expect(md).toContain("Words: 30 November.");
    expect(md).not.toContain("Home");
    expect(md).not.toContain("alert");
    expect(md).not.toContain("<input");
    expect(md).not.toMatch(/\n{3,}/);
  });

  it("name the twin at the page's path plus .md, the home page at /index.md", () => {
    expect(markdownPath("/")).toBe("/index.md");
    expect(markdownPath("/posts/length")).toBe("/posts/length.md");
    expect(markdownPath("/methodology")).toBe("/methodology.md");
  });
});

describe("llms.txt", () => {
  it("has the shape the checker's own rule accepts, lists every post and every static page, and points at markdown twins", () => {
    const posts = getAllPosts().map(toMeta);
    const text = llmsIndex(posts);
    const shape = llmsShape(text);
    expect(shape.ok, shape.problem).toBe(true);
    expect(shape.title).toBe("geo-observatory");
    expect(shape.sections).toBeGreaterThanOrEqual(4);
    for (const p of posts) expect(text).toContain(`/posts/${p.slug}.md`);
    expect(text).toContain("/methodology.md");
    expect(text).toContain("/index.md");
    expect(text).not.toMatch(/will be cited/i);
    expect(text).toContain("not a chance of being cited");
  });
});

describe("declared actions and the API description", () => {
  it("the check action targets this site and every page node validates", () => {
    const action = checkAction();
    expect(action["@type"]).toBe("CheckAction");
    expect((action.target as { urlTemplate: string }).urlTemplate).toBe("https://www.geo-observatory.com/check?url={url}");
    expect(validate(website())).toEqual([]);
    expect(validate(webPage("Glossary", "/glossary"))).toEqual([]);
    const off = { ...webPage("x", "/x"), potentialAction: { "@type": "SearchAction", target: { urlTemplate: "https://other.example/?q={q}" } } };
    expect(validate(off)).toContain("potentialAction.target.urlTemplate must be on this site");
  });

  it("the OpenAPI document names the two routes, their statuses and the rate limits, without a key", () => {
    const doc = openapiDocument();
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toEqual(["/api/check", "/api/site"]);
    expect(Object.keys(doc.paths["/api/check"].get.responses)).toEqual(["200", "400", "422", "429"]);
    expect(doc.info.description).toMatch(/10 page checks per minute/);
    expect(JSON.stringify(doc)).not.toMatch(/api[_-]?key|bearer/i);
    expect(JSON.stringify(doc)).toContain("not a chance of being cited");
  });
});
