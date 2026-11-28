/**
 * Main-content extraction. The dataset stored the readability main block of
 * each page (python readability-lxml, Document.summary) and its short title.
 * The closest thing in Node is Mozilla's Readability. Boundaries differ on
 * some pages, which the methodology page says.
 *
 * The HTML passed in is parsed, measured and dropped. Nothing is stored.
 */
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import type { PageSignals } from "./checkTypes";
import { computeFeatures, type PageFeatures } from "./features";

export interface ExtractResult {
  title: string;
  features: PageFeatures;
  /** Readability found an article block. False means the whole body was measured instead. */
  usedReadability: boolean;
  /** Signs that most content is rendered by JavaScript after load. */
  looksJsRendered: boolean;
  /** Number of script tags in the raw HTML. */
  scriptCount: number;
  /** Presence checks for the "not proven" block (llms_txt is filled in by the route). */
  signals: Omit<PageSignals, "llms_txt">;
}

const JS_WORD_THRESHOLD = 50;
const JS_HTML_THRESHOLD = 100_000;
const JS_SCRIPT_THRESHOLD = 20;

function documentTitle(document: Document): string {
  const title = document.querySelector("title")?.textContent ?? "";
  return title.replace(/\s+/g, " ").trim();
}

/** Booleans only. Runs on the full document before Readability strips anything. */
function detectSignals(document: Document): Omit<PageSignals, "js_rendered" | "llms_txt"> {
  const has = (selector: string) => document.querySelector(selector) !== null;
  return {
    json_ld: has('script[type="application/ld+json"]'),
    dated:
      has("time") ||
      has('meta[property="article:modified_time"]') ||
      has('meta[property="article:published_time"]') ||
      has('meta[name="last-modified"]') ||
      has('[itemprop="dateModified"]'),
    author: has('meta[name="author"]') || has('[rel="author"]') || has('[itemprop="author"]') || has('meta[property="article:author"]'),
  };
}

export function extractPage(html: string, url: string, question = ""): ExtractResult {
  const { document } = parseHTML(html);
  const scriptCount = document.querySelectorAll("script").length;
  const fallbackTitle = documentTitle(document);
  const presence = detectSignals(document as unknown as Document);

  let contentHtml = "";
  let title = fallbackTitle;
  let usedReadability = false;
  try {
    const article = new Readability(document as unknown as Document, { charThreshold: 100 }).parse();
    if (article && article.content) {
      contentHtml = article.content;
      title = (article.title || fallbackTitle).replace(/\s+/g, " ").trim();
      usedReadability = true;
    }
  } catch {
    usedReadability = false;
  }

  // Readability mutates the document, so re-parse for the fallback case.
  let target: ParentNode & Node;
  if (usedReadability) {
    target = parseHTML(contentHtml).document as unknown as ParentNode & Node;
  } else {
    const fresh = parseHTML(html).document;
    target = (fresh.body ?? fresh) as unknown as ParentNode & Node;
  }
  const features = computeFeatures(target, title, question);

  const looksJsRendered =
    features.word_count < JS_WORD_THRESHOLD && (html.length > JS_HTML_THRESHOLD || scriptCount > JS_SCRIPT_THRESHOLD);

  void url; // reserved for relative URL handling if Readability needs it later
  return {
    title,
    features,
    usedReadability,
    looksJsRendered,
    scriptCount,
    signals: { ...presence, js_rendered: looksJsRendered },
  };
}
