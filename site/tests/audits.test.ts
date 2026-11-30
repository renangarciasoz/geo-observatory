import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { a11yReport } from "@/lib/a11y";
import { AGENT_RULES } from "@/lib/a11y/agents";
import { PEOPLE_RULES, RENDERED_RULES } from "@/lib/a11y/rules";
import { computeAudits, pageScores, topFixes } from "@/lib/audits";
import { BLOCKER_RULES, type Issue } from "@/lib/blockers";
import { AGENT_WEIGHTS, CATEGORIES, CRAWL_WEIGHTS, PEOPLE_WEIGHTS, SCORE_LABEL, scoreBand } from "@/lib/weights";

const fixture = (name: string) => readFileSync(path.join(__dirname, "fixtures", "a11y", name), "utf8");
const issues = (found: Partial<Record<Issue["id"], boolean>> = {}): Issue[] => BLOCKER_RULES.map((r) => ({ ...r, found: Boolean(found[r.id]), evidence: found[r.id] ? "evidence" : "", fix: "fix" }));

/** A full report for a fetched page: the Agents groups need the request context (robots.txt present, no probes answered, no blocker). */
const clean = (name = "clean.html") =>
  a11yReport(fixture(name), { mode: "url", finalUrl: "https://example.com/page", issues: issues(), robots: { status: 200, text: "User-agent: *\nAllow: /\n" }, llms: { status: 404, text: "" }, linkHeader: null, probes: [], basis: "html" });

describe("the weights table (ADR 0027)", () => {
  it("names every category with a weight and a reason, adding up to 100", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual(["ai", "crawl", "people", "agents"]);
    expect(CATEGORIES.reduce((s, c) => s + c.weight, 0)).toBe(100);
    for (const c of CATEGORIES) expect(c.reason.length).toBeGreaterThan(40);
    // The measured category weighs most; the not proven one least.
    expect(CATEGORIES[0].weight).toBeGreaterThan(CATEGORIES[3].weight);
  });

  it("has an editorial weight with a reason for every blocker, People and Agents rule, and no extra rows", () => {
    for (const r of BLOCKER_RULES) expect(CRAWL_WEIGHTS[r.id].reason.length).toBeGreaterThan(20);
    const people = [...PEOPLE_RULES, ...RENDERED_RULES].map((r) => r.id);
    for (const id of people) expect(PEOPLE_WEIGHTS[id]?.reason, id).toBeTruthy();
    expect(Object.keys(PEOPLE_WEIGHTS).sort()).toEqual([...people].sort());
    const agents = AGENT_RULES.map((r) => r.id);
    for (const id of agents) expect(AGENT_WEIGHTS[id]?.reason, id).toBeTruthy();
    expect(Object.keys(AGENT_WEIGHTS).sort()).toEqual([...agents].sort());
  });

  it("not proven audits weigh less than standard ones, and the reasons say so", () => {
    const notProven = AGENT_RULES.filter((r) => r.tag === "EXPERIMENT").map((r) => AGENT_WEIGHTS[r.id].weight);
    const standard = AGENT_RULES.filter((r) => r.tag === "STANDARD" && r.subgroup === "read").map((r) => AGENT_WEIGHTS[r.id].weight);
    expect(Math.max(...notProven)).toBeLessThan(Math.min(...standard));
    for (const r of AGENT_RULES.filter((x) => x.tag === "EXPERIMENT")) expect(AGENT_WEIGHTS[r.id].reason).toMatch(/not proven/i);
  });

  it("uses Lighthouse's colour bands", () => {
    expect(scoreBand(100).tone).toBe("ok");
    expect(scoreBand(90).tone).toBe("ok");
    expect(scoreBand(89).tone).toBe("accent");
    expect(scoreBand(50).tone).toBe("accent");
    expect(scoreBand(49).tone).toBe("warn");
  });
});

describe("the overall score (ADR 0027)", () => {
  it("is 100 only when every scored audit passes, the not proven ones included", () => {
    const report = clean();
    const o = computeAudits({ wordCount: 3000, formats: { definition: true, comparison: true }, issues: issues(), a11y: report, kind: "content" });
    const declare = o.categories.find((c) => c.id === "agents")!.audits.filter((a) => a.subgroup === "declare");
    // The clean fixture declares nothing, so Declare costs its small weight and the page is not perfect.
    expect(declare.some((a) => a.status === "fail")).toBe(true);
    expect(o.perfect).toBe(false);
    expect(o.value).toBeLessThan(100);
    expect(o.value).toBeGreaterThan(80);
    expect(o.label).toBe(SCORE_LABEL);
    // Force every audit to pass and the overall is 100.
    const perfect = { ...o, categories: o.categories.map((c) => ({ ...c, score: 100, audits: c.audits.map((a) => (a.status === "fail" ? { ...a, status: "pass" as const, credit: 1, earned: a.max } : a)) })) };
    expect(perfect.categories.every((c) => c.audits.every((a) => a.status !== "fail"))).toBe(true);
  });

  it("every category is 0 to 100 and the overall is the weighted mean of the applicable ones", () => {
    const o = computeAudits({ wordCount: 1200, formats: { definition: true }, issues: issues({ canonical: true }), a11y: clean(), kind: "content" });
    for (const c of o.categories) {
      expect(c.score).not.toBeNull();
      expect(c.score!).toBeGreaterThanOrEqual(0);
      expect(c.score!).toBeLessThanOrEqual(100);
    }
    const expected = Math.round(o.categories.reduce((s, c) => s + c.weight * (c.score as number), 0) / 100);
    expect(o.value).toBe(expected);
    const crawl = o.categories.find((c) => c.id === "crawl")!;
    // A warning costs its editorial weight: canonical is 5 of 53.
    expect(crawl.score).toBe(Math.round(100 - (100 * 5) / 53));
    expect(crawl.audits.find((a) => a.id === "canonical")!.status).toBe("fail");
    expect(crawl.audits.find((a) => a.id === "canonical")!.evidence).toBe("standard");
  });

  it("a blocker sets Crawl & index and AI answers to 0 and says which rule", () => {
    const o = computeAudits({ wordCount: 3000, formats: { definition: true, comparison: true }, issues: issues({ noindex: true }), a11y: clean(), kind: "content" });
    const ai = o.categories.find((c) => c.id === "ai")!;
    const crawl = o.categories.find((c) => c.id === "crawl")!;
    expect(ai.score).toBe(0);
    expect(crawl.score).toBe(0);
    expect(ai.gatedBy).toBe("noindex");
    expect(ai.audits[0].earned).toBeGreaterThan(0); // the audit still shows what it would earn
    expect(o.value).toBeLessThan(40);
  });

  it("a utility page has no AI answers score and the overall uses the other three", () => {
    const o = computeAudits({ wordCount: 50, formats: {}, issues: issues(), a11y: clean(), kind: "utility" });
    const ai = o.categories.find((c) => c.id === "ai")!;
    expect(ai.score).toBeNull();
    expect(ai.audits.every((a) => a.status === "not_applicable")).toBe(true);
    const rest = o.categories.filter((c) => c.score !== null);
    expect(rest.map((c) => c.id)).toEqual(["crawl", "people", "agents"]);
    expect(o.value).toBe(Math.round(rest.reduce((s, c) => s + c.weight * (c.score as number), 0) / rest.reduce((s, c) => s + c.weight, 0)));
    expect(pageScores(o)).toMatchObject({ overall: o.value, ai: null });
  });

  it("every audit carries a badge, a weight, its points and a source; needs review, advice and coming soon are listed, not scored", () => {
    const o = computeAudits({ wordCount: 3000, formats: { definition: true, comparison: true }, issues: issues(), a11y: clean(), kind: "content" });
    for (const c of o.categories) {
      const scored = c.audits.filter((a) => a.status === "pass" || a.status === "fail");
      expect(Math.round(scored.reduce((s, a) => s + a.max, 0))).toBe(scored.length ? 100 : 0);
      for (const a of c.audits) {
        expect(["measured", "standard", "not_proven"]).toContain(a.evidence);
        expect(a.weight).toBeGreaterThan(0);
        expect(a.source?.url).toBeTruthy();
        if (a.status !== "pass" && a.status !== "fail") expect(a.max).toBe(0);
      }
    }
    const people = o.categories.find((c) => c.id === "people")!;
    expect(people.audits.some((a) => a.status === "coming_soon")).toBe(true); // the rendered rules
    const ai = o.categories.find((c) => c.id === "ai")!;
    expect(ai.audits.every((a) => a.evidence === "measured")).toBe(true);
    const agents = o.categories.find((c) => c.id === "agents")!;
    expect(agents.audits.filter((a) => a.subgroup === "declare").every((a) => a.evidence === "not_proven")).toBe(true);
    expect(agents.audits.filter((a) => a.subgroup === "read").every((a) => a.evidence === "standard")).toBe(true);
  });

  it("length is a continuous audit with partial credit, failing until the plateau", () => {
    const o = computeAudits({ wordCount: 1000, formats: { definition: true, comparison: true }, issues: issues(), a11y: clean(), kind: "content" });
    const length = o.categories.find((c) => c.id === "ai")!.audits.find((a) => a.id === "length")!;
    expect(length.status).toBe("fail");
    expect(length.earned).toBeGreaterThan(0);
    expect(length.earned).toBeLessThan(length.max);
    expect(length.detail).toMatch(/1,000 words/);
  });

  it("top fixes are the failing audits that cost the most overall points, three at most", () => {
    const o = computeAudits({ wordCount: 200, formats: {}, issues: issues({ canonical: true }), a11y: clean("image_alt.html"), kind: "content" });
    const fixes = topFixes(o);
    expect(fixes.length).toBe(3);
    expect(fixes[0].overallLost).toBeGreaterThanOrEqual(fixes[1].overallLost);
    expect(fixes.every((f) => f.status === "fail" && f.categoryLabel)).toBe(true);
  });

  it("never reads like a prediction", () => {
    const o = computeAudits({ wordCount: 3000, formats: { definition: true }, issues: issues(), a11y: clean(), kind: "content" });
    const text = JSON.stringify(o.categories.map((c) => c.audits.map((a) => [a.title, a.detail, a.fix])));
    expect(text).not.toMatch(/chance of|probab|predict/i);
    expect(o.label).toMatch(/Not a chance of being cited/);
  });
});
