import { describe, expect, it } from "vitest";
import { benchmarks } from "@/lib/benchmarks";
import { compare, nearestPageType, selectGroup, whereLabel } from "@/lib/compare";
import { deriveFeatures, type PageFeatures } from "@/lib/features";

function page(overrides: Partial<PageFeatures> = {}): PageFeatures {
  return {
    char_count: 9000,
    word_count: 1400,
    heading_h1: 1,
    heading_h2: 4,
    heading_h3: 3,
    heading_h4: 0,
    heading_h5: 0,
    heading_h6: 0,
    heading_total: 8,
    paragraph_count: 30,
    avg_para_words: 40,
    list_count: 2,
    list_item_count: 8,
    list_density: 0.267,
    table_count: 0,
    image_count: 1,
    link_count: 12,
    bold_count: 3,
    code_block_count: 0,
    has_code: false,
    title_question_match: 0.5,
    info_density: 0.6,
    has_numbers: true,
    has_definition: true,
    has_qa_format: false,
    has_howto: false,
    has_comparison: false,
    language: "en",
    avg_sentence_length: 18,
    unique_word_ratio: 0.45,
    ...overrides,
  };
}

describe("benchmarks.json", () => {
  it("has an all-industries group for every length band", () => {
    for (const band of benchmarks.length_bands) {
      expect(benchmarks.groups.some((g) => g.length_band === band && g.industry === "all"), band).toBe(true);
    }
  });

  it("only contains groups at or above the minimum size", () => {
    for (const g of benchmarks.groups) {
      if (g.industry === "all") continue;
      expect(g.n_top).toBeGreaterThanOrEqual(benchmarks.min_group_size);
      expect(g.n_rest).toBeGreaterThanOrEqual(benchmarks.min_group_size);
    }
  });
});

describe("selectGroup", () => {
  it("returns the exact industry group when it exists", () => {
    const { group, fallback } = selectGroup("1k-2k", "technology");
    expect(group.industry).toBe("technology");
    expect(fallback).toBe(false);
  });

  it("falls back to all industries when the group was too small", () => {
    const { group, fallback } = selectGroup("<100", "technology");
    expect(group.industry).toBe("all");
    expect(fallback).toBe(true);
  });

  it("does not flag a fallback when all was requested", () => {
    expect(selectGroup("5k+", "all").fallback).toBe(false);
  });
});

describe("whereLabel", () => {
  const q = { p25: 10, p50: 20, p75: 30 };
  it("labels against the middle half", () => {
    expect(whereLabel(5, q)).toBe("below");
    expect(whereLabel(10, q)).toBe("within");
    expect(whereLabel(30, q)).toBe("within");
    expect(whereLabel(31, q)).toBe("above");
  });
});

describe("nearestPageType", () => {
  it("assigns the cluster profiles to themselves", () => {
    expect(nearestPageType(2772, 3.8).name).toBe("Long reference articles");
    expect(nearestPageType(491, 0).name).toBe("Thin pages");
    expect(nearestPageType(1174, 9.1).name).toBe("Focused, smaller sites");
  });

  it("uses length alone for very short pages", () => {
    expect(nearestPageType(40, null).name).toBe("Thin pages");
  });
});

describe("compare", () => {
  it("builds a full comparison with suggestions tied to findings", () => {
    const f = page();
    const d = deriveFeatures(f);
    const c = compare(f, d, "technology", true);
    expect(c.lengthBand).toBe("1k-2k");
    expect(c.group.industry).toBe("technology");
    expect(c.metrics.map((m) => m.key)).toContain("word_count");
    expect(c.metrics.map((m) => m.key)).toContain("title_question_match");
    expect(c.formats).toHaveLength(5);
    const ids = c.suggestions.map((s) => s.id);
    expect(ids).toContain("comparison"); // page has no comparison
    expect(ids).not.toContain("definition"); // page has a definition
    expect(ids).toContain("seo");
    for (const s of c.suggestions) expect(s.href).toMatch(/^\/(length|formats|page-types|seo|platforms)$/);
  });

  it("hides the title metric without a question", () => {
    const f = page();
    const c = compare(f, deriveFeatures(f), "all", false);
    expect(c.metrics.map((m) => m.key)).not.toContain("title_question_match");
  });

  it("leads with length for very short pages", () => {
    const f = page({ word_count: 40, heading_total: 0 });
    const c = compare(f, deriveFeatures(f), "all", false);
    expect(c.suggestions[0].id).toBe("length-short");
    expect(c.metrics.map((m) => m.key)).not.toContain("headings_per_1k");
  });

  it("notes diminishing returns on very long pages", () => {
    const f = page({ word_count: 8000 });
    const c = compare(f, deriveFeatures(f), "all", false);
    expect(c.suggestions.map((s) => s.id)).toContain("length-long");
  });
});
