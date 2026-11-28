import { describe, expect, it } from "vitest";
import { actionStatus, buildActions, type GroupProfile, type PageSummary } from "@/lib/actions";
import { allFormatEffects, formatEffect, lengthEffect } from "@/lib/effects";

const group: GroupProfile = {
  length_band: "1k-2k",
  industry: "all",
  n_top: 372,
  n_rest: 2928,
  word_count: { p25: 1187, p50: 1439, p75: 1722 },
  formats: { numbers: 0.83, definition: 0.75, howto: 0.39, comparison: 0.34, qa_format: 0.05 },
};

function page(overrides: Partial<PageSummary> = {}): PageSummary {
  return {
    word_count: 1400,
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

  it("derives the length effect from the length curve", () => {
    const up = lengthEffect("<100", "1k-2k");
    expect(up.direction).toBe("positive");
    expect(up.estimate).toBeGreaterThan(20);
    expect(up.n).toBeGreaterThan(1000);
    expect(lengthEffect("1k-2k", "1k-2k").direction).toBe("none");
  });
});

describe("buildActions", () => {
  it("returns nothing when every measured metric is in range", () => {
    expect(buildActions(page(), group)).toEqual([]);
  });

  it("never turns a metric without a measured effect into an action", () => {
    // Only word count and the format flags exist in PageSummary; a page with wild
    // structure numbers has no way to produce a structure action.
    const actions = buildActions(page({ word_count: 1400 }), group);
    expect(actions.every((a) => a.kind === "length" || a.kind === "format")).toBe(true);
    expect(actions.map((a) => a.id)).not.toContain("headings");
  });

  it("never recommends formats with a negative or non-significant effect", () => {
    const actions = buildActions(page({ formats: { numbers: false, definition: true, howto: false, comparison: true, qa_format: false } }), group);
    expect(actions).toEqual([]);
  });

  it("recommends a missing definition and comparison, sorted by effect size", () => {
    const actions = buildActions(page({ formats: { numbers: true, definition: false, howto: true, comparison: false, qa_format: true } }), group);
    expect(actions.map((a) => a.id)).toEqual(["format-comparison", "format-definition"]);
    expect(actions[0].priority).toBeGreaterThan(actions[1].priority);
    expect(actions[0].effect.ciLow).toBeGreaterThan(0);
    expect(actions[0].target.label).toContain("34%");
  });

  it("recommends more length when the page is below the band and the next band measured higher", () => {
    const actions = buildActions(page({ word_count: 80 }), group);
    expect(actions[0].id).toBe("length");
    expect(actions[0].kind).toBe("length");
    expect(actions[0].effect.direction).toBe("positive");
    expect(actions[0].target.low).toBe(1187);
    expect(actions[0].priority).toBeGreaterThan(0);
  });

  it("does not ask for more words when the page is below the band but inside the same length band", () => {
    // 1,100 words is under p25 but still "1k-2k": the curve has no effect inside a band.
    expect(buildActions(page({ word_count: 1100 }), group).some((a) => a.kind === "length")).toBe(false);
  });

  it("does not ask to trim when the longer band did not measure lower", () => {
    const wide: GroupProfile = { ...group, length_band: "2k-5k", word_count: { p25: 2200, p50: 3000, p75: 4500 } };
    expect(buildActions(page({ word_count: 9000 }), wide).some((a) => a.kind === "length")).toBe(false);
  });

  it("puts the larger effect first when length and a format both apply", () => {
    const actions = buildActions(page({ word_count: 80, formats: { numbers: true, definition: false, howto: true, comparison: true, qa_format: true } }), group);
    expect(actions.map((a) => a.id)).toEqual(["length", "format-definition"]);
  });
});

describe("actionStatus", () => {
  it("marks a resolved action as done and an unchanged one as no change", () => {
    const before = buildActions(page({ formats: { numbers: true, definition: false, howto: true, comparison: false, qa_format: true } }), group);
    const nowPage = page({ formats: { numbers: true, definition: true, howto: true, comparison: false, qa_format: true } });
    const now = buildActions(nowPage, group);
    const definition = before.find((a) => a.id === "format-definition")!;
    const comparison = before.find((a) => a.id === "format-comparison")!;
    expect(actionStatus(definition, nowPage, now)).toBe("done");
    expect(actionStatus(comparison, nowPage, now)).toBe("no_change");
  });

  it("marks a length action as improved when the page moved toward the range", () => {
    const before = buildActions(page({ word_count: 80 }), group)[0];
    const nowPage = page({ word_count: 400 });
    const now = buildActions(nowPage, group);
    expect(actionStatus(before, nowPage, now)).toBe("improved");
  });
});
