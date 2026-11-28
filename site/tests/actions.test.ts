import { describe, expect, it } from "vitest";
import { actionStatus, buildActions, type GroupProfile, type PageSummary } from "@/lib/actions";
import { allFormatEffects, formatEffect, lengthEffect } from "@/lib/effects";

const FORMATS = { numbers: 0.83, definition: 0.75, howto: 0.39, comparison: 0.34, qa_format: 0.05 };

/** 1k-2k band with the 2k-5k band above it (the step measured about +5 points). */
const mid: GroupProfile = {
  length_band: "1k-2k",
  industry: "all",
  n_top: 372,
  n_rest: 2928,
  word_count: { p25: 1187, p50: 1439, p75: 1722 },
  formats: FORMATS,
  next_band: { length_band: "2k-5k", word_count: { p25: 2290, p50: 2900, p75: 3900 }, n_top: 346 },
};

/** Under 100 words with the 100-500 band above it (the step measured about +17 points). */
const tiny: GroupProfile = {
  length_band: "<100",
  industry: "all",
  n_top: 157,
  n_rest: 3362,
  word_count: { p25: 14, p50: 28, p75: 50 },
  formats: FORMATS,
  next_band: { length_band: "100-500", word_count: { p25: 150, p50: 260, p75: 400 }, n_top: 174 },
};

/** 2k-5k with 5k+ above it: the step is under one point, so there is no length effect. */
const long: GroupProfile = {
  length_band: "2k-5k",
  industry: "all",
  n_top: 346,
  n_rest: 2096,
  word_count: { p25: 2290, p50: 2900, p75: 3900 },
  formats: FORMATS,
  next_band: { length_band: "5k+", word_count: { p25: 5800, p50: 7500, p75: 12000 }, n_top: 186 },
};

/** 5k+ has no band above it. */
const top: GroupProfile = { ...long, length_band: "5k+", word_count: { p25: 5800, p50: 7500, p75: 12000 }, next_band: null };

function page(overrides: Partial<PageSummary> = {}): PageSummary {
  return {
    word_count: 3000,
    formats: { numbers: true, definition: true, howto: true, comparison: true, qa_format: true },
    ...overrides,
  };
}

describe("measured effects", () => {
  it("reads the format coefficients and classifies their direction", () => {
    expect(formatEffect("definition").direction).toBe("positive");
    expect(formatEffect("comparison").direction).toBe("positive");
    expect(formatEffect("numbers").direction).toBe("negative");
    expect(formatEffect("howto").direction).toBe("negative");
    expect(formatEffect("qa_format").direction).toBe("none");
    expect(allFormatEffects()).toHaveLength(5);
  });

  it("derives band steps from the length curve", () => {
    const first = lengthEffect("<100", "100-500");
    expect(first.direction).toBe("positive");
    expect(first.estimate).toBeGreaterThan(10);
    expect(first.n).toBeGreaterThan(1000);
    expect(lengthEffect("1k-2k", "2k-5k").direction).toBe("positive");
    expect(lengthEffect("2k-5k", "5k+").direction).toBe("none");
    expect(lengthEffect("1k-2k", "1k-2k").direction).toBe("none");
  });
});

describe("buildActions", () => {
  it("returns nothing when every measured metric is in range", () => {
    expect(buildActions(page(), long)).toEqual([]);
    expect(buildActions(page({ word_count: 9000 }), top)).toEqual([]);
  });

  it("never turns a metric without a measured effect into an action", () => {
    // PageSummary only carries word count and the format flags: there is no
    // input through which headings, tables, images or links could become one.
    const actions = buildActions(page({ word_count: 80 }), tiny);
    expect(actions.every((a) => a.kind === "length" || a.kind === "format")).toBe(true);
  });

  it("never recommends formats with a negative or non-significant effect", () => {
    const actions = buildActions(page({ formats: { numbers: false, definition: true, howto: false, comparison: true, qa_format: false } }), long);
    expect(actions).toEqual([]);
  });

  it("recommends a missing definition and comparison, sorted by effect size", () => {
    const actions = buildActions(page({ formats: { numbers: true, definition: false, howto: true, comparison: false, qa_format: true } }), long);
    expect(actions.map((a) => a.id)).toEqual(["format-comparison", "format-definition"]);
    expect(actions[0].priority).toBeGreaterThan(actions[1].priority);
    expect(actions[0].effect.ciLow).toBeGreaterThan(0);
    expect(actions[0].target.label).toContain("34%");
  });

  it("recommends more length when the next band up measured higher", () => {
    const actions = buildActions(page({ word_count: 80 }), tiny);
    expect(actions[0].id).toBe("length");
    expect(actions[0].effect.direction).toBe("positive");
    expect(actions[0].target.low).toBe(150);
    expect(actions[0].n).toBe(174);
    expect(actions[0].priority).toBeGreaterThan(10);
  });

  it("still asks for more length in the 1k-2k band, where the next step is small but measured", () => {
    const actions = buildActions(page({ word_count: 1400 }), mid);
    expect(actions.map((a) => a.id)).toEqual(["length"]);
    expect(actions[0].priority).toBeGreaterThan(1);
    expect(actions[0].priority).toBeLessThan(10);
  });

  it("asks for nothing on length once the curve is flat, and never asks to trim", () => {
    expect(buildActions(page({ word_count: 2500 }), long).some((a) => a.kind === "length")).toBe(false);
    expect(buildActions(page({ word_count: 20000 }), top).some((a) => a.kind === "length")).toBe(false);
  });

  it("puts the larger effect first when length and a format both apply", () => {
    const actions = buildActions(page({ word_count: 80, formats: { numbers: true, definition: false, howto: true, comparison: true, qa_format: true } }), tiny);
    expect(actions.map((a) => a.id)).toEqual(["length", "format-definition"]);
  });
});

describe("actionStatus", () => {
  it("marks a resolved action as done and an unchanged one as no change", () => {
    const before = buildActions(page({ formats: { numbers: true, definition: false, howto: true, comparison: false, qa_format: true } }), long);
    const nowPage = page({ formats: { numbers: true, definition: true, howto: true, comparison: false, qa_format: true } });
    const now = buildActions(nowPage, long);
    const definition = before.find((a) => a.id === "format-definition")!;
    const comparison = before.find((a) => a.id === "format-comparison")!;
    expect(actionStatus(definition, nowPage, now)).toBe("done");
    expect(actionStatus(comparison, nowPage, now)).toBe("no_change");
  });

  it("marks a length action as improved when the page moved toward the range", () => {
    const before = buildActions(page({ word_count: 80 }), tiny)[0];
    const nowPage = page({ word_count: 95 });
    const now = buildActions(nowPage, tiny);
    expect(actionStatus(before, nowPage, now)).toBe("improved");
  });

  it("marks a length action as done once the page reached the range", () => {
    const before = buildActions(page({ word_count: 80 }), tiny)[0];
    const nowPage = page({ word_count: 3000 });
    const now = buildActions(nowPage, long);
    expect(actionStatus(before, nowPage, now)).toBe("done");
  });
});
