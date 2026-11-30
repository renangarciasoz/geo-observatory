import { describe, expect, it } from "vitest";
import { bandSummary } from "@/lib/effects";
import { computeScore, lengthControlPoints, lengthCredit, lengthCreditForWords, plateauBand } from "@/lib/score";

const none = { issues: [] as { severity: "blocker" | "warning"; found: boolean }[] };

describe("AI answers score (ADR 0027, the shape from ADR 0023)", () => {
  it("weights are the measured effects up to the plateau and add up to 100", () => {
    expect(plateauBand()).toBe("2k-5k"); // the 2k-5k to 5k+ step is under one point, the length finding
    const s = computeScore({ wordCount: 3000, formats: { definition: true, comparison: true }, ...none });
    expect(s.value).toBe(100);
    expect(computeScore({ wordCount: 9000, formats: { definition: true, comparison: true }, ...none }).value).toBe(100);
    expect(s.parts.map((p) => p.id)).toEqual(["length", "definition", "comparison"]);
    const length = s.parts[0];
    expect(length.weight).toBeCloseTo(bandSummary("2k-5k").points - bandSummary("<100").points, 6);
    expect(s.parts[1].weight).toBeCloseTo(2.3986, 3);
    expect(s.parts[2].weight).toBeCloseTo(2.5053, 3);
    expect(length.max).toBeGreaterThan(s.parts[1].max + s.parts[2].max); // length dominates, as in the data
  });

  it("length credit is continuous between the control points, in log words", () => {
    const points = lengthControlPoints();
    expect(points.map((p) => p.band)).toEqual(["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"]);
    expect(points[0].credit).toBe(0);
    expect(points[4].credit).toBe(1);
    expect(points[5].credit).toBe(1); // past the plateau the curve is flat for the score
    for (let i = 1; i < 5; i += 1) expect(points[i].credit).toBeGreaterThan(points[i - 1].credit);
    // Monotonic in words, and strictly between the control points' credits inside a band.
    let last = -1;
    for (const words of [10, 50, 100, 224, 400, 707, 1000, 1414, 2000, 3162, 5000, 20000]) {
      const c = lengthCreditForWords(words).credit;
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
    const mid = lengthCreditForWords(1000).credit;
    expect(mid).toBeGreaterThan(points[2].credit);
    expect(mid).toBeLessThan(points[3].credit);
    expect(lengthCreditForWords(0).credit).toBe(0);
    // Full credit from the start of the plateau band, as the length finding says.
    expect(points[4].words).toBe(2000);
    expect(lengthCreditForWords(1999).credit).toBeLessThan(1);
    expect(lengthCreditForWords(2000).credit).toBe(1);
    expect(lengthCreditForWords(3162).credit).toBe(1);
    // The band version agrees with the control points.
    expect(lengthCredit("1k-2k").credit).toBeCloseTo(points[3].credit, 6);
    expect(lengthCredit("5k+").credit).toBe(1);
  });

  it("a short page with no formats scores 0, a long one with both scores 100, the middle in between", () => {
    expect(computeScore({ wordCount: 40, formats: {}, ...none }).value).toBe(0);
    const mid = computeScore({ wordCount: 1500, formats: {}, ...none });
    expect(mid.value).toBeGreaterThan(0);
    expect(mid.value).toBeLessThan(100);
    expect(computeScore({ wordCount: 1500, formats: {}, ...none }).value).toBeGreaterThan(computeScore({ wordCount: 300, formats: {}, ...none }).value);
  });

  it("a definition or a comparison adds its share and nothing else does", () => {
    const base = computeScore({ wordCount: 1500, formats: {}, ...none }).value;
    const withDef = computeScore({ wordCount: 1500, formats: { definition: true }, ...none }).value;
    const withAll = computeScore({ wordCount: 1500, formats: { definition: true, numbers: true, howto: true, qa_format: true }, ...none }).value;
    expect(withDef).toBeGreaterThan(base);
    expect(withAll).toBe(withDef); // negative and non-significant formats carry no weight
  });

  it("a hard blocker gates the score to 0; a warning does not", () => {
    const gated = computeScore({ wordCount: 9000, formats: { definition: true, comparison: true }, issues: [{ severity: "blocker", found: true }] });
    expect(gated.value).toBe(0);
    expect(gated.gated).toBe(true);
    expect(gated.parts[0].earned).toBeGreaterThan(0); // the data-backed part is still shown
    const warned = computeScore({ wordCount: 9000, formats: { definition: true, comparison: true }, issues: [{ severity: "warning", found: true }, { severity: "blocker", found: false }] });
    expect(warned.value).toBe(100);
    expect(warned.gated).toBe(false);
  });

  it("never reads like a prediction", () => {
    const s = computeScore({ wordCount: 3000, formats: { definition: true }, ...none });
    expect(s.note).not.toMatch(/chance|probab|predict/i);
    for (const p of s.parts) expect(p.evidence).not.toMatch(/chance|probab|predict/i);
  });
});
