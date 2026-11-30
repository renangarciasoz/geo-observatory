/**
 * AI crawler user-agent tokens, from each vendor's own documentation.
 * Checked on the date in each entry. Re-check these pages before a release
 * (ADR 0014): vendors add and rename bots without notice.
 *
 * purpose:
 * - search:   indexes pages so they can be cited in answers. Blocking it keeps
 *             the page out of that product's answers.
 * - user:     fetches a page when a person asks about it. Vendors say
 *             robots.txt may not apply, but a disallow still signals intent.
 * - training: collects pages for model training. Blocking it does not affect
 *             whether the page is cited.
 * - control:  a robots.txt-only token with no crawler of its own.
 * - agent:    fetches pages for an agent acting on a person's request. Not a
 *             citation path, so the GEO blocker treats it as a warning; the
 *             Agents checks (docs/accessibility.md) read it with the user fetchers.
 */
export type CrawlerPurpose = "search" | "user" | "training" | "control" | "agent";

export interface Crawler {
  token: string;
  vendor: string;
  product: string;
  purpose: CrawlerPurpose;
  /** What a disallow does, in the vendor's words, shortened. */
  effect: string;
  source: string;
  checked: string;
}

export const CRAWLERS: Crawler[] = [
  {
    token: "OAI-SearchBot",
    vendor: "OpenAI",
    product: "ChatGPT search",
    purpose: "search",
    effect: "Sites that disallow OAI-SearchBot are not shown in ChatGPT search answers.",
    source: "https://platform.openai.com/docs/bots",
    checked: "2026-11-28",
  },
  {
    token: "ChatGPT-User",
    vendor: "OpenAI",
    product: "ChatGPT",
    purpose: "user",
    effect: "Used when a user asks ChatGPT about a page. Not used for automatic crawling; robots.txt rules may not apply.",
    source: "https://platform.openai.com/docs/bots",
    checked: "2026-11-28",
  },
  {
    token: "GPTBot",
    vendor: "OpenAI",
    product: "model training",
    purpose: "training",
    effect: "Disallowing GPTBot says the content should not be used to train OpenAI's models. It does not affect search.",
    source: "https://platform.openai.com/docs/bots",
    checked: "2026-11-28",
  },
  {
    token: "PerplexityBot",
    vendor: "Perplexity",
    product: "Perplexity search index",
    purpose: "search",
    effect: "Perplexity's crawler for its search index. Disallowing it keeps the page out of Perplexity's results.",
    source: "https://docs.perplexity.ai/guides/bots",
    checked: "2026-11-28",
  },
  {
    token: "Perplexity-User",
    vendor: "Perplexity",
    product: "Perplexity",
    purpose: "user",
    effect: "Fetches a page when a user asks about it. Perplexity says robots.txt is generally not applied to these requests.",
    source: "https://docs.perplexity.ai/guides/bots",
    checked: "2026-11-28",
  },
  {
    token: "Googlebot",
    vendor: "Google",
    product: "Google Search, including AI Overviews",
    purpose: "search",
    effect: "Rules for Googlebot affect Google Search and all its features, which is where AI Overviews live.",
    source: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers",
    checked: "2026-11-28",
  },
  {
    token: "Google-Extended",
    vendor: "Google",
    product: "Gemini and Vertex AI (training and grounding)",
    purpose: "control",
    effect: "A robots.txt-only token with no crawler of its own. Disallowing it stops use for Gemini training and grounding; it does not affect Search or AI Overviews.",
    source: "https://developers.google.com/crawling/docs/google-extended",
    checked: "2026-11-28",
  },
  {
    token: "Google-Agent",
    vendor: "Google",
    product: "agents hosted on Google infrastructure (Gemini, AI Mode actions)",
    purpose: "agent",
    effect: "Navigates the web and performs actions on a user's request. Google says user-triggered fetchers generally ignore robots.txt, so a disallow is a signal, not a lock.",
    source: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers",
    checked: "2026-11-30",
  },
  {
    token: "Claude-SearchBot",
    vendor: "Anthropic",
    product: "Claude search",
    purpose: "search",
    effect: "Disallowing it prevents indexing for Claude's search, which may reduce visibility in its answers.",
    source: "https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
    checked: "2026-11-28",
  },
  {
    token: "Claude-User",
    vendor: "Anthropic",
    product: "Claude",
    purpose: "user",
    effect: "Fetches a page when a user asks about it. Disallowing it prevents retrieval for user queries.",
    source: "https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
    checked: "2026-11-28",
  },
  {
    token: "ClaudeBot",
    vendor: "Anthropic",
    product: "model training",
    purpose: "training",
    effect: "Disallowing ClaudeBot excludes the site from Anthropic's training data. It does not affect search or user requests.",
    source: "https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
    checked: "2026-11-28",
  },
];

export function crawlersByPurpose(purpose: CrawlerPurpose): Crawler[] {
  return CRAWLERS.filter((c) => c.purpose === purpose);
}
