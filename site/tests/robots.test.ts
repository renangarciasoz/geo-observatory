import { describe, expect, it } from "vitest";
import { isAllowed, parseRobots } from "@/lib/robots";

const SAMPLE = `# comment
User-agent: *
Disallow: /private/
Allow: /private/public-note
Sitemap: https://example.com/sitemap.xml

User-agent: GPTBot
User-agent: ClaudeBot
Disallow: /

User-agent: OAI-SearchBot
Disallow: /drafts/*.html$
Allow: /

User-agent: Googlebot
Disallow:
`;

describe("parseRobots", () => {
  it("groups consecutive user-agent lines and keeps line numbers", () => {
    const file = parseRobots(SAMPLE);
    expect(file.groups).toHaveLength(4);
    expect(file.groups[1].agents).toEqual(["gptbot", "claudebot"]);
    expect(file.groups[1].rules[0]).toMatchObject({ type: "disallow", path: "/", line: 9 });
    expect(file.sitemaps).toEqual(["https://example.com/sitemap.xml"]);
  });
});

describe("isAllowed", () => {
  const file = parseRobots(SAMPLE);

  it("uses the star group for crawlers without their own group", () => {
    expect(isAllowed(file, "PerplexityBot", "/private/x").allowed).toBe(false);
    expect(isAllowed(file, "PerplexityBot", "/private/x").matchedAgent).toBe("*");
    expect(isAllowed(file, "PerplexityBot", "/blog").allowed).toBe(true);
  });

  it("lets the longest match win, allow on ties", () => {
    expect(isAllowed(file, "PerplexityBot", "/private/public-note").allowed).toBe(true);
  });

  it("matches a crawler's own group, case-insensitively", () => {
    const v = isAllowed(file, "gptbot", "/anything");
    expect(v.allowed).toBe(false);
    expect(v.matchedAgent).toBe("gptbot");
    expect(v.rule?.raw).toBe("Disallow: /");
  });

  it("supports wildcards and end anchors", () => {
    expect(isAllowed(file, "OAI-SearchBot", "/drafts/post.html").allowed).toBe(false);
    expect(isAllowed(file, "OAI-SearchBot", "/drafts/post.html?x=1").allowed).toBe(true);
    expect(isAllowed(file, "OAI-SearchBot", "/posts/a.html").allowed).toBe(true);
  });

  it("treats an empty disallow as allow everything", () => {
    expect(isAllowed(file, "Googlebot", "/private/x").allowed).toBe(true);
  });

  it("allows everything when the file is empty", () => {
    expect(isAllowed(parseRobots(""), "GPTBot", "/").allowed).toBe(true);
  });

  it("prefers the longest matching token", () => {
    const f = parseRobots("User-agent: Googlebot\nDisallow: /a\n\nUser-agent: Googlebot-News\nDisallow: /b\n");
    expect(isAllowed(f, "Googlebot-News", "/b").allowed).toBe(false);
    expect(isAllowed(f, "Googlebot-News", "/a").allowed).toBe(true);
  });
});
