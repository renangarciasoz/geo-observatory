import { describe, expect, it } from "vitest";
import { bandSummary } from "@/lib/effects";
import { computeScore, lengthCredit, plateauBand } from "@/lib/score";

const none = { issues: [] as { severity: "blocker" | "warning"; found: boolean }[] };

describe("readiness score (ADR 0023)", () => {
  it("weights are the measured effects up to the plateau and add up to 100", () => {
    expect(plateauBand()).toBe("2k-5k"); // the 2k-5k to 5k+ step is under one point, the length finding
    const s = computeScore({ band: "2k-5k", formats: { definition: true, comparison: true }, ...none });
    expect(s.value).toBe(100);
    expect(computeScore({ band: "5k+", formats: { definition: true, comparison: true }, ...none }).value).toBe(100);
    expect(s.parts.map((p) => p.id)).toEqual(["length", "definition", "comparison"]);
    const length = s.parts[0];
    expect(length.weight).toBeCloseTo(bandSummary("2k-5k").points - bandSummary("<100").points, 6);
    expect(s.parts[1].weight).toBeCloseTo(2.3986, 3);
    expect(s.parts[2].weight).toBeCloseTo(2.5053, 3);
    expect(length.max).toBeGreaterThan(s.parts[1].max + s.parts[2].max); // length dominates, as in the data
  });

  it("a short page with no formats scores 0, a long one with both scores 100, the middle in between", () => {
    expect(computeScore({ band: "<100", formats: {}, ...none }).value).toBe(0);
    const mid = computeScore({ band: "1k-2k", formats: {}, ...none });
    expect(mid.value).toBeGreaterThan(0);
    expect(mid.value).toBeLessThan(100);
    expect(lengthCredit("1k-2k").credit).toBeGreaterThan(lengthCredit("100-500").credit);
    expect(lengthCredit("2k-5k").credit).toBe(1);
    expect(lengthCredit("5k+").credit).toBe(1);
  });

  it("a definition or a comparison adds its share and nothing else does", () => {
    const base = computeScore({ band: "1k-2k", formats: {}, ...none }).value;
    const withDef = computeScore({ band: "1k-2k", formats: { definition: true }, ...none }).value;
    const withAll = computeScore({ band: "1k-2k", formats: { definition: true, numbers: true, howto: true, qa_format: true }, ...none }).value;
    expect(withDef).toBeGreaterThan(base);
    expect(withAll).toBe(withDef); // negative and non-significant formats carry no weight
  });

  it("a hard blocker gates the score to 0; a warning does not", () => {
    const gated = computeScore({ band: "5k+", formats: { definition: true, comparison: true }, issues: [{ severity: "blocker", found: true }] });
    expect(gated.value).toBe(0);
    expect(gated.gated).toBe(true);
    expect(gated.parts[0].earned).toBeGreaterThan(0); // the data-backed part is still shown
    const warned = computeScore({ band: "5k+", formats: { definition: true, comparison: true }, issues: [{ severity: "warning", found: true }, { severity: "blocker", found: false }] });
    expect(warned.value).toBe(100);
    expect(warned.gated).toBe(false);
  });

  it("never reads like a prediction", () => {
    const s = computeScore({ band: "2k-5k", formats: { definition: true }, ...none });
    expect(s.note).not.toMatch(/chance|probab|predict/i);
  });
});
