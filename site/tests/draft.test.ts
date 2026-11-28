import { describe, expect, it } from "vitest";
import { draftToDocument, looksLikeHtml, textToHtml } from "@/lib/draft";

describe("draft conversion", () => {
  it("recognises pasted HTML", () => {
    expect(looksLikeHtml("<p>Hello</p>")).toBe(true);
    expect(looksLikeHtml("Just text with a < sign")).toBe(false);
  });

  it("turns plain text into paragraphs, headings and lists", () => {
    const html = textToHtml("# Title\n\nFirst paragraph\nsame paragraph.\n\n- one\n- two\n\n## Sub");
    expect(html).toBe("<h1>Title</h1>\n<p>First paragraph same paragraph.</p>\n<ul><li>one</li><li>two</li></ul>\n<h2>Sub</h2>");
  });

  it("escapes angle brackets in plain text", () => {
    expect(textToHtml("a < b")).toBe("<p>a &lt; b</p>");
  });

  it("wraps content in a document with the title", () => {
    const doc = draftToDocument("Hello world", "My <draft>");
    expect(doc).toContain("<title>My &lt;draft&gt;</title>");
    expect(doc).toContain("<p>Hello world</p>");
  });
});
