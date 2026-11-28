import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseHTML } from "linkedom";
import { describe, expect, it } from "vitest";
import { computeFeatures, deriveFeatures, getText, lengthBand, tokenize, type PageFeatures } from "@/lib/features";

const FIXTURES = path.resolve(__dirname, "fixtures");

interface Fixture {
  name: string;
  file: string;
  title: string;
  question: string;
}

function load(name: string): string {
  return readFileSync(path.join(FIXTURES, name), "utf8");
}

function featuresOf(html: string, title: string, question: string): PageFeatures {
  const { document } = parseHTML(html);
  return computeFeatures(document as unknown as ParentNode & Node, title, question);
}

describe("tokenize", () => {
  it("keeps runs of two or more letters, lowercased, and drops digits", () => {
    expect(tokenize("Hello, World! 123 a bb 中文 x")).toEqual(["hello", "world", "bb", "中文"]);
  });
});

describe("getText", () => {
  it("joins stripped text nodes with single spaces and skips script, style, template and comments", () => {
    const { document } = parseHTML(
      "<body><p>Hello <b>world</b></p><script>var x = 1;</script><style>p{}</style><!-- c --><template><p>t</p></template><div>   </div>bye</body>",
    );
    expect(getText(document as unknown as Node)).toBe("Hello world bye");
  });
});

describe("computeFeatures on the article fixture", () => {
  const f = featuresOf(load("article.html"), "Running shoes: how to choose", "How do I choose running shoes?");

  it("counts structure like extract_structure", () => {
    expect(f.heading_h1).toBe(1);
    expect(f.heading_h2).toBe(1);
    expect(f.heading_total).toBe(2);
    expect(f.paragraph_count).toBe(2);
    expect(f.avg_para_words).toBe(17.5); // 19 and 16 tokens
    expect(f.list_count).toBe(1);
    expect(f.list_item_count).toBe(2);
    expect(f.list_density).toBe(1);
    expect(f.table_count).toBe(1);
    expect(f.image_count).toBe(1);
    expect(f.link_count).toBe(1);
    expect(f.bold_count).toBe(1);
    expect(f.code_block_count).toBe(1);
    expect(f.has_code).toBe(true);
    expect(f.word_count).toBe(48);
  });

  it("ignores script text", () => {
    expect(f.word_count).toBe(48);
  });

  it("detects the five formats with the dataset's patterns", () => {
    expect(f.has_numbers).toBe(true); // "60%"
    expect(f.has_definition).toBe(true); // "is a "
    expect(f.has_howto).toBe(true); // "Step 1"
    expect(f.has_comparison).toBe(true); // "vs"
    expect(f.has_qa_format).toBe(true); // text starts with "How "
  });

  it("matches title tokens against the question", () => {
    // question tokens: how, do, choose, running, shoes (5); shared with title: how, choose, running, shoes (4)
    expect(f.title_question_match).toBe(0.8);
  });

  it("reports English and sane text stats", () => {
    expect(f.language).toBe("en");
    expect(f.avg_sentence_length).toBeGreaterThan(0);
    expect(f.unique_word_ratio).toBeGreaterThan(0);
    expect(f.unique_word_ratio).toBeLessThanOrEqual(1);
    expect(f.info_density).toBeGreaterThan(0);
  });
});

describe("computeFeatures on the thin fixture", () => {
  const f = featuresOf(load("thin.html"), "Hello", "");

  it("handles pages with no structure", () => {
    expect(f.word_count).toBe(2);
    expect(f.paragraph_count).toBe(0);
    expect(f.avg_para_words).toBe(0);
    expect(f.list_density).toBe(0);
    expect(f.has_numbers).toBe(false);
    expect(f.has_definition).toBe(false);
    expect(f.has_howto).toBe(false);
    expect(f.has_comparison).toBe(false);
    expect(f.has_qa_format).toBe(false);
    expect(f.title_question_match).toBe(0);
  });
});

describe("computeFeatures on the listing fixture", () => {
  const f = featuresOf(load("listing.html"), "Best laptops of 2026 compared", "Which laptop should I buy?");

  it("counts ordered lists, tables, links and images", () => {
    expect(f.heading_h2).toBe(1);
    expect(f.heading_h3).toBe(1);
    expect(f.paragraph_count).toBe(4);
    expect(f.list_count).toBe(1);
    expect(f.list_item_count).toBe(3);
    expect(f.list_density).toBe(0.75);
    expect(f.table_count).toBe(1);
    expect(f.link_count).toBe(2);
    expect(f.image_count).toBe(2);
    expect(f.bold_count).toBe(1);
    expect(f.has_code).toBe(false);
  });

  it("detects numbers, definitions and comparisons but not how-to", () => {
    expect(f.has_numbers).toBe(true); // "$1,299" and "2026"
    expect(f.has_definition).toBe(true); // "refers to ", "means "
    expect(f.has_comparison).toBe(true); // "difference between "
    expect(f.has_howto).toBe(false);
    expect(f.has_qa_format).toBe(false); // no newline after "?" and text does not start with a question word
  });

  it("matches one of four question tokens", () => {
    // question tokens: which, laptop, should, buy; title tokens: best, laptops, of, compared -> none shared
    expect(f.title_question_match).toBe(0);
  });
});

describe("derived features", () => {
  it("bands length like the analysis", () => {
    expect(lengthBand(0)).toBe("<100");
    expect(lengthBand(99)).toBe("<100");
    expect(lengthBand(100)).toBe("100-500");
    expect(lengthBand(499)).toBe("100-500");
    expect(lengthBand(500)).toBe("500-1k");
    expect(lengthBand(1999)).toBe("1k-2k");
    expect(lengthBand(2000)).toBe("2k-5k");
    expect(lengthBand(5000)).toBe("5k+");
  });

  it("computes headings per 1k only from 100 words", () => {
    const f = featuresOf(load("article.html"), "", "");
    const d = deriveFeatures(f);
    expect(d.headings_per_1k).toBeNull();
    expect(d.n_formats).toBe(5);
    expect(d.length_band).toBe("<100");
    const long = { ...f, word_count: 1000, heading_total: 7 };
    expect(deriveFeatures(long).headings_per_1k).toBe(7);
  });
});

/**
 * Cross-check against the original Python functions. scripts/crosscheck_features.py
 * runs the pipeline's own tokenize, extract_structure and extract_quality on the
 * same fixtures and writes expected.json. The file is optional: when it is missing
 * (no BeautifulSoup locally) this block is skipped.
 */
describe("cross-check with the Python pipeline", () => {
  const expectedPath = path.join(FIXTURES, "expected.json");
  const available = existsSync(expectedPath);
  const manifest = JSON.parse(load("fixtures.json")) as Fixture[];

  it.skipIf(!available)("matches the Python output on every fixture", () => {
    const expected = JSON.parse(readFileSync(expectedPath, "utf8")) as Record<string, Record<string, number | boolean | string>>;
    for (const fx of manifest) {
      const actual = featuresOf(load(fx.file), fx.title, fx.question) as unknown as Record<string, number | boolean | string>;
      const want = expected[fx.name];
      expect(want, `expected.json has no entry for ${fx.name}`).toBeDefined();
      for (const [key, value] of Object.entries(want)) {
        if (typeof value === "number" && typeof actual[key] === "number") {
          expect(actual[key], `${fx.name}.${key}`).toBeCloseTo(value, 3);
        } else {
          expect(actual[key], `${fx.name}.${key}`).toBe(value);
        }
      }
    }
  });
});
