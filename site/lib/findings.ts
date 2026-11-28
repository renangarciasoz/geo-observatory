/**
 * The five findings, in one place: used by the home cards, the finding
 * pages, the checker's suggestions and the navigation between pages.
 */

export interface Finding {
  slug: "platforms" | "seo" | "length" | "formats" | "page-types";
  href: string;
  /** Short question, used in chips and navigation. */
  question: string;
  /** The finding as a headline. */
  title: string;
  /** One line for the home card. */
  short: string;
  /** The chart subtitle. */
  subtitle: string;
  /** Two to four sentences. */
  body: string[];
  caveat: string;
  source: string;
  tags: string[];
}

export const SOURCE_LINE = "Source: GEO Citation Lab (CC BY 4.0)";

export const FINDINGS: Finding[] = [
  {
    slug: "platforms",
    href: "/platforms",
    question: "What does ChatGPT reward?",
    title: "ChatGPT leans hard on a few sources. Perplexity spreads the credit.",
    short: "ChatGPT cites about 7 sources per answer, Perplexity about 17. Each ChatGPT source carries roughly 10x the weight.",
    subtitle: "Sources per answer and median influence score, by platform",
    body: [
      "ChatGPT cites about 7 sources per answer and uses most of what it cites: the median influence score is 0.25. Google AI Overviews cites about 15 and Perplexity about 17, and most of those sources barely show up in the answer (median 0.03 and 0.02).",
      "So a citation means different things on each platform. On ChatGPT it usually means your text shaped the answer. On Perplexity it often means you made the list.",
      "That is why every other finding compares pages within a platform, as a percentile, and never by raw score.",
    ],
    caveat: "Google answered fewer questions (555 of 602), because AI Overviews don't show for every search. Influence is measured from text overlap with the answer, not from what the model actually read.",
    source: SOURCE_LINE,
    tags: ["platforms", "sources per answer"],
  },
  {
    slug: "seo",
    href: "/seo",
    question: "Does SEO help?",
    title: "Stronger SEO doesn't mean more influence in AI answers",
    short: "Domain Rating is slightly negatively correlated with influence on all three platforms, between -0.10 and -0.17.",
    subtitle: "Correlation between Domain Rating and influence percentile, within platform",
    body: [
      "Among cited pages, sites with a higher Domain Rating don't carry more weight in the answer. The correlation is slightly negative on all three platforms, and it stays slightly negative in a model that holds page length, structure, format and industry fixed.",
      "Being the number one source of an answer has nothing to do with Domain Rating either: the odds ratio is 1.00.",
      "Big domains that get cited a lot, like YouTube, Reddit and social platforms, tend to have low influence because the score is based on text and those pages have little of it.",
    ],
    caveat: "This only says what happens once a page is cited. The dataset has no pages that were never cited, so it can't tell whether authority helps a page get picked in the first place.",
    source: SOURCE_LINE,
    tags: ["domain rating", "authority"],
  },
  {
    slug: "length",
    href: "/length",
    question: "How long should a page be?",
    title: "Longer pages carry more weight, up to a point",
    short: "Influence rises with length on every platform. Gains flatten after about 2,000 words, and ChatGPT dips past 5,000.",
    subtitle: "Median influence percentile by page length, per platform",
    body: [
      "Page length is the strongest signal in the data. Pages under 100 words are barely used. Ten times more words is worth about 13 percentile points in the linear model, and almost triples the odds of being the number one source.",
      "The gains get smaller past 2,000 words. ChatGPT peaks in the 2,000 to 5,000 band and drops a little above that. Google and Perplexity keep rising slowly.",
      "Structure matters once size is taken out: ten more headings per 1,000 words was worth about 3 percentile points.",
    ],
    caveat: "Influence is based on text overlap with the answer, so longer pages have more text to match. Part of this effect comes from how the score is built.",
    source: SOURCE_LINE,
    tags: ["length", "structure"],
  },
  {
    slug: "formats",
    href: "/formats",
    question: "Which formats help?",
    title: "Once page length is fixed, only definitions and comparisons help",
    short: "At the same length, a definition is worth about +2.4 percentile points and a comparison +2.5. An FAQ format does nothing.",
    subtitle: "Effect of each content format on influence percentile, with 95% confidence intervals",
    body: [
      "Looked at alone, pages with numbers, definitions or comparisons have much higher influence. Most of that is page length: pages with a definition are about eight times longer than pages without one.",
      "Holding length, structure, platform and industry fixed, definitions (+2.4 points) and comparisons (+2.5 points) still help. A Q&A format does nothing. How-to steps are slightly negative, and numbers flip to slightly negative.",
      "What works also depends on the industry. In news and finance, numbers and definitions have the biggest raw lift. In commerce, local and technology, the lift is small.",
    ],
    caveat: "The industry heatmap shows raw lift, not adjusted for length. The model effects are small compared with length, and the model explains about a fifth of the variation.",
    source: SOURCE_LINE,
    tags: ["definition", "comparison", "numbers", "how-to", "Q&A"],
  },
  {
    slug: "page-types",
    href: "/page-types",
    question: "What kind of page wins?",
    title: "A focused page from a small site holds its own",
    short: "Three kinds of cited pages. Focused, well-structured pages from low-authority sites had the highest average influence.",
    subtitle: "Average influence percentile by page type, from k-means clustering (k = 3)",
    body: [
      "Clustering cited pages on length, structure, formats, Domain Rating and title match gives three types. Long reference articles: about 2,800 words, most formats, mid authority, the number one source most often. Thin pages: about 500 words, no headings, few formats, lowest influence. Focused pages from smaller sites: about 1,200 words, very structured, titles that match the question, Domain Rating around 31, and the highest average influence.",
      "A focused, structured page from a small site can match a big site's long article. A big domain doesn't save a thin page.",
    ],
    caveat: "The clusters are a description, not a model. They were built on pages with text and a Domain Rating, about half of the dataset.",
    source: SOURCE_LINE,
    tags: ["page types", "clusters"],
  },
];

export function findingBySlug(slug: string): Finding | undefined {
  return FINDINGS.find((f) => f.slug === slug);
}

export function neighbours(slug: Finding["slug"]): { prev?: Finding; next?: Finding; index: number } {
  const index = FINDINGS.findIndex((f) => f.slug === slug);
  return { prev: FINDINGS[index - 1], next: FINDINGS[index + 1], index };
}

export const PLATFORMS = {
  chatgpt: { label: "ChatGPT", color: "#10a37f" },
  google: { label: "Google AI Overviews", color: "#4285f4" },
  perplexity: { label: "Perplexity", color: "#20808d" },
} as const;

export type PlatformKey = keyof typeof PLATFORMS;
