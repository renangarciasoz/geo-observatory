import { describe, expect, it } from "vitest";
import { countBlockers, runBlockers, type BlockerInput } from "@/lib/blockers";
import { buildChecklist } from "@/lib/checklist";
import { buildActions, type GroupProfile } from "@/lib/actions";

function input(overrides: Partial<BlockerInput> = {}, doc: Partial<BlockerInput["doc"]> = {}): BlockerInput {
  return {
    url: "https://example.com/guide",
    finalUrl: "https://example.com/guide",
    status: 200,
    hops: [],
    xRobotsTag: null,
    html: "<html><body><h1>Guide</h1><p>" + "word ".repeat(300) + "</p></body></html>",
    doc: {
      metaRobots: [],
      canonical: "https://example.com/guide",
      title: "A guide",
      h1Count: 1,
      scriptCount: 2,
      jsonLd: [],
      classAndIds: "article content",
      bodyText: "Guide " + "word ".repeat(300),
      ...doc,
    },
    robots: { status: 200, text: "User-agent: *\nAllow: /\n" },
    ...overrides,
  };
}

function byId(issues: ReturnType<typeof runBlockers>, id: string) {
  return issues.find((i) => i.id === id)!;
}

describe("runBlockers", () => {
  it("reports all seven rules and finds nothing on a clean page", () => {
    const issues = runBlockers(input());
    expect(issues).toHaveLength(7);
    expect(issues.every((i) => !i.found)).toBe(true);
    expect(countBlockers(issues)).toEqual({ found: 0, total: 7, blockers: 0, warnings: 0 });
  });

  it("flags a non-2xx final status with the chain as evidence", () => {
    const issues = runBlockers(input({ status: 404 }));
    const http = byId(issues, "http");
    expect(http.found).toBe(true);
    expect(http.severity).toBe("blocker");
    expect(http.evidence).toContain("404 https://example.com/guide");
  });

  it("warns on a long redirect chain", () => {
    const issues = runBlockers(input({ hops: [{ url: "http://example.com/guide", status: 301 }, { url: "https://example.com/guide/", status: 302 }] }));
    const http = byId(issues, "http");
    expect(http.found).toBe(true);
    expect(http.severity).toBe("warning");
    expect(http.evidence).toContain("301 http://example.com/guide");
  });

  it("finds noindex in a meta tag or the X-Robots-Tag header", () => {
    expect(byId(runBlockers(input({}, { metaRobots: ["noindex, follow"] })), "noindex")).toMatchObject({ found: true, evidence: '<meta name="robots" content="noindex, follow">' });
    expect(byId(runBlockers(input({ xRobotsTag: "noindex" })), "noindex")).toMatchObject({ found: true, evidence: "X-Robots-Tag: noindex" });
    expect(byId(runBlockers(input({}, { metaRobots: ["index, follow"] })), "noindex").found).toBe(false);
  });

  it("reads robots.txt for the AI crawlers and tells search from training", () => {
    const trainingOnly = runBlockers(input({ robots: { status: 200, text: "User-agent: GPTBot\nDisallow: /\n" } }));
    const t = byId(trainingOnly, "robots_ai");
    expect(t.found).toBe(true);
    expect(t.severity).toBe("warning");
    expect(t.evidence).toContain("GPTBot (OpenAI, training): User-agent: gptbot, line 2: Disallow: /");
    expect(t.fix).toContain("training");

    const searchBlocked = runBlockers(input({ robots: { status: 200, text: "User-agent: *\nDisallow: /guide\n" } }));
    const s = byId(searchBlocked, "robots_ai");
    expect(s.found).toBe(true);
    expect(s.severity).toBe("blocker");
    expect(s.evidence).toContain("OAI-SearchBot");
    expect(s.evidence).toContain("Googlebot");
  });

  it("treats a missing robots.txt as allow all and an unreachable one as unchecked", () => {
    expect(byId(runBlockers(input({ robots: { status: 404, text: "" } })), "robots_ai")).toMatchObject({ found: false });
    expect(byId(runBlockers(input({ robots: null })), "robots_ai")).toMatchObject({ found: false, fix: expect.stringContaining("could not be fetched") });
    expect(byId(runBlockers(input({ robots: { status: 503, text: "" } })), "robots_ai")).toMatchObject({ found: true, severity: "warning" });
  });

  it("warns when the canonical points to another URL, ignoring trivial differences", () => {
    expect(byId(runBlockers(input({}, { canonical: "https://example.com/other" })), "canonical").found).toBe(true);
    expect(byId(runBlockers(input({}, { canonical: "http://example.com/guide/" })), "canonical").found).toBe(false);
    expect(byId(runBlockers(input({}, { canonical: "/guide?utm_source=x" })), "canonical").found).toBe(false);
    expect(byId(runBlockers(input({}, { canonical: null })), "canonical").found).toBe(false);
  });

  it("flags JavaScript-only pages by thin server text plus heavy markup", () => {
    const thin = runBlockers(input({ html: "<script></script>".repeat(30) }, { bodyText: "Loading", scriptCount: 30 }));
    expect(byId(thin, "thin_html")).toMatchObject({ found: true, severity: "blocker" });
    const short = runBlockers(input({ html: "<p>Hi</p>" }, { bodyText: "Hi there", scriptCount: 0 }));
    expect(byId(short, "thin_html").found).toBe(false);
  });

  it("finds paywall markers in JSON-LD and class names", () => {
    expect(byId(runBlockers(input({}, { jsonLd: ['{"@type":"NewsArticle","isAccessibleForFree":false}'] })), "paywall").found).toBe(true);
    expect(byId(runBlockers(input({}, { classAndIds: "article piano-template" })), "paywall").found).toBe(true);
    expect(byId(runBlockers(input()), "paywall").found).toBe(false);
  });

  it("flags a missing title or h1", () => {
    expect(byId(runBlockers(input({}, { title: "" })), "title_h1")).toMatchObject({ found: true, evidence: expect.stringContaining("<title>") });
    expect(byId(runBlockers(input({}, { h1Count: 0 })), "title_h1")).toMatchObject({ found: true, evidence: "no <h1>" });
  });
});

describe("checklist counts", () => {
  const group: GroupProfile = {
    length_band: "2k-5k",
    industry: "all",
    n_top: 346,
    n_rest: 2096,
    word_count: { p25: 2290, p50: 2900, p75: 3900 },
    formats: { numbers: 0.83, definition: 0.75, howto: 0.39, comparison: 0.34, qa_format: 0.05 },
    next_band: { length_band: "5k+", word_count: { p25: 5800, p50: 7500, p75: 12000 }, n_top: 186 },
  };

  it("counts found blockers and failing checks, never a weighted score", () => {
    const formats = { numbers: false, definition: false, howto: false, comparison: true, qa_format: false };
    const actions = buildActions({ word_count: 3000, formats }, group);
    const issues = runBlockers(input({ status: 404 }, { h1Count: 0 }));
    const list = buildChecklist(issues, actions, formats);
    expect(list.blockers).toEqual({ found: 2, total: 7, hard: 1, warnings: 1 });
    expect(list.checks.total).toBe(6);
    expect(list.checks.passing).toBe(5); // only the definition check fails
    expect(list.checks.items.find((c) => c.id === "numbers")?.status).toBe("info");
    expect(list.checks.items.find((c) => c.id === "qa_format")?.status).toBe("info");
    expect(list.line).toBe("Blockers: 2 of 7 found · Data-backed checks: 5 of 6 passing");
    expect(JSON.stringify(list)).not.toMatch(/score|grade|weight/i);
  });

  it("passes everything on a clean, complete page", () => {
    const formats = { numbers: true, definition: true, howto: true, comparison: true, qa_format: true };
    const list = buildChecklist(runBlockers(input()), buildActions({ word_count: 3000, formats }, group), formats);
    expect(list.line).toBe("Blockers: 0 of 7 found · Data-backed checks: 6 of 6 passing");
  });
});
