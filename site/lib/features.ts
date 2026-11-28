/**
 * Page feature extraction, ported from reference/pipeline/citation_features.py
 * (functions tokenize, extract_structure, extract_quality).
 *
 * The goal is like-for-like numbers with the dataset, so the regexes and the
 * rounding mirror the Python code even where a different choice would be
 * nicer. The input is the DOM of the main-content block (see lib/extract.ts),
 * which is what the dataset measured.
 *
 * Nothing here keeps a reference to the page. Functions take text or a DOM
 * node and return numbers and booleans.
 */

export interface PageFeatures {
  char_count: number;
  word_count: number;
  heading_h1: number;
  heading_h2: number;
  heading_h3: number;
  heading_h4: number;
  heading_h5: number;
  heading_h6: number;
  heading_total: number;
  paragraph_count: number;
  avg_para_words: number;
  list_count: number;
  list_item_count: number;
  list_density: number;
  table_count: number;
  image_count: number;
  link_count: number;
  bold_count: number;
  code_block_count: number;
  has_code: boolean;
  title_question_match: number;
  info_density: number;
  has_numbers: boolean;
  has_definition: boolean;
  has_qa_format: boolean;
  has_howto: boolean;
  has_comparison: boolean;
  language: "en" | "zh";
  avg_sentence_length: number;
  unique_word_ratio: number;
}

/** Derived values the analysis added on top of the raw features. */
export interface DerivedFeatures {
  /** Headings per 1,000 words. Null under 100 words, as in the analysis. */
  headings_per_1k: number | null;
  /** How many of the five content formats the page has, 0 to 5. */
  n_formats: number;
  length_band: LengthBand;
}

export type LengthBand = "<100" | "100-500" | "500-1k" | "1k-2k" | "2k-5k" | "5k+";

export const LENGTH_BANDS: LengthBand[] = ["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"];

export const FORMAT_KEYS = ["numbers", "definition", "howto", "comparison", "qa_format"] as const;
export type FormatKey = (typeof FORMAT_KEYS)[number];

// Same list as STOP_WORDS in citation_features.py.
const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "shall", "can", "to", "of", "in", "for",
  "on", "with", "at", "by", "from", "as", "into", "through", "during",
  "before", "after", "above", "below", "between", "and", "but", "or",
  "not", "no", "nor", "so", "yet", "both", "either", "neither", "each",
  "this", "that", "these", "those", "it", "its", "he", "she", "they",
  "we", "you", "me", "him", "her", "us", "them", "my", "your",
  "his", "our", "their", "which", "who", "whom", "what", "where",
  "when", "how", "if", "then", "than", "more", "most", "also", "very",
]);

/** Python: round(x, digits). Half-even on exact ties is not reproduced; ties are rare on measured data. */
export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Python: re.findall(r"[a-zA-Z一-鿿]{2,}", text.lower()) */
export function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z一-鿿]{2,}/g) ?? [];
}

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE"]);

/**
 * BeautifulSoup get_text(" ", strip=True): every text node stripped, empty
 * ones dropped, the rest joined with single spaces. Script, style and
 * template text is left out, as modern BeautifulSoup does.
 */
export function getText(root: Node): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === TEXT_NODE) {
      const value = (node.nodeValue ?? "").trim();
      if (value) parts.push(value);
      return;
    }
    if (node.nodeType === ELEMENT_NODE && SKIPPED_TAGS.has((node as Element).tagName.toUpperCase())) {
      return;
    }
    if (node.nodeType !== ELEMENT_NODE && node.nodeType !== 9 && node.nodeType !== 11) {
      return; // comments, doctype and other non-content nodes
    }
    for (const child of Array.from(node.childNodes)) walk(child);
  };
  walk(root);
  return parts.join(" ");
}

type StructureFeatures = Pick<
  PageFeatures,
  | "char_count" | "word_count"
  | "heading_h1" | "heading_h2" | "heading_h3" | "heading_h4" | "heading_h5" | "heading_h6" | "heading_total"
  | "paragraph_count" | "avg_para_words" | "list_count" | "list_item_count" | "list_density"
  | "table_count" | "image_count" | "link_count" | "bold_count" | "code_block_count" | "has_code"
>;

/** Python: extract_structure(soup, text, words) */
export function extractStructure(root: ParentNode, text: string, words: string[]): StructureFeatures {
  const count = (selector: string) => root.querySelectorAll(selector).length;
  const headings = [1, 2, 3, 4, 5, 6].map((level) => count(`h${level}`));
  const paragraphs = Array.from(root.querySelectorAll("p"));
  const paraWordCounts = paragraphs.map((p) => tokenize(getText(p)).length);
  const listItems = count("li");
  const nPara = Math.max(paragraphs.length, 1);
  const codeBlocks = count("pre, code");

  return {
    char_count: Array.from(text).length,
    word_count: words.length,
    heading_h1: headings[0],
    heading_h2: headings[1],
    heading_h3: headings[2],
    heading_h4: headings[3],
    heading_h5: headings[4],
    heading_h6: headings[5],
    heading_total: headings.reduce((a, b) => a + b, 0),
    paragraph_count: paragraphs.length,
    avg_para_words: paraWordCounts.length ? roundTo(mean(paraWordCounts), 1) : 0,
    list_count: count("ul, ol"),
    list_item_count: listItems,
    list_density: roundTo(listItems / nPara, 3),
    table_count: count("table"),
    image_count: count("img"),
    link_count: count("a[href]"),
    bold_count: count("strong, b"),
    code_block_count: codeBlocks,
    has_code: codeBlocks > 0,
  };
}

type QualityFeatures = Pick<
  PageFeatures,
  | "title_question_match" | "info_density" | "has_numbers" | "has_definition" | "has_qa_format"
  | "has_howto" | "has_comparison" | "language" | "avg_sentence_length" | "unique_word_ratio"
>;

/** Python: extract_quality(text, cit_title, question) */
export function extractQuality(text: string, title: string, question: string): QualityFeatures {
  const qTokens = new Set(tokenize(question));
  const tTokens = new Set(tokenize(title));
  let shared = 0;
  for (const t of tTokens) if (qTokens.has(t)) shared += 1;
  const titleMatch = qTokens.size ? roundTo(shared / Math.max(qTokens.size, 1), 3) : 0;

  const lower = text.toLowerCase();
  const allTokens = lower.match(/\S+/g) ?? [];
  const contentTokens = allTokens.filter((t) => !STOP_WORDS.has(t) && t.length > 2);
  const infoDensity = roundTo(contentTokens.length / Math.max(allTokens.length, 1), 3);

  const cnChars = (text.match(/[一-鿿]/g) ?? []).length;
  const alphaOrCn = (text.match(/[a-zA-Z一-鿿]/g) ?? []).length;
  const language: "en" | "zh" = alphaOrCn > 0 && cnChars / alphaOrCn > 0.3 ? "zh" : "en";

  const sentences = text
    .split(/[.!?。！？]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 5);
  const avgSentenceLength = sentences.length
    ? roundTo(mean(sentences.map((s) => s.split(/\s+/).length)), 1)
    : 0;

  const wordList = lower.match(/[a-z一-鿿]+/g) ?? [];
  const uniqueRatio = roundTo(new Set(wordList).size / Math.max(wordList.length, 1), 4);

  return {
    title_question_match: titleMatch,
    info_density: infoDensity,
    has_numbers: /\d+[.,]?\d*\s*%|\$\s*[\d,]+|\d{4,}/.test(text),
    has_definition: /(?:is a |refers to |defined as |means )/i.test(text),
    has_qa_format: /\?\s*\n|^what |^how |^why |^when /im.test(text),
    has_howto: /step \d|how to |first\b.*\bthen\b/i.test(text),
    has_comparison: /\bvs\.?\b|compared to |versus |difference between /i.test(text),
    language,
    avg_sentence_length: avgSentenceLength,
    unique_word_ratio: uniqueRatio,
  };
}

/** All raw features for one main-content DOM, the way the pipeline computed them for one citation. */
export function computeFeatures(root: ParentNode & Node, title: string, question = ""): PageFeatures {
  const text = getText(root);
  const words = tokenize(text);
  return {
    ...extractStructure(root, text, words),
    ...extractQuality(text, title, question),
  };
}

export function lengthBand(wordCount: number): LengthBand {
  if (wordCount < 100) return "<100";
  if (wordCount < 500) return "100-500";
  if (wordCount < 1000) return "500-1k";
  if (wordCount < 2000) return "1k-2k";
  if (wordCount < 5000) return "2k-5k";
  return "5k+";
}

/** Same definitions as section 6 of analysis/class_project.R. */
export function deriveFeatures(f: PageFeatures): DerivedFeatures {
  const nFormats =
    Number(f.has_numbers) + Number(f.has_definition) + Number(f.has_howto) +
    Number(f.has_comparison) + Number(f.has_qa_format);
  return {
    headings_per_1k: f.word_count >= 100 ? (f.heading_total / f.word_count) * 1000 : null,
    n_formats: nFormats,
    length_band: lengthBand(f.word_count),
  };
}

export function formatFlags(f: PageFeatures): Record<FormatKey, boolean> {
  return {
    numbers: f.has_numbers,
    definition: f.has_definition,
    howto: f.has_howto,
    comparison: f.has_comparison,
    qa_format: f.has_qa_format,
  };
}
