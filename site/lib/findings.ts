/**
 * Shared constants for charts and posts. The findings' text now lives in
 * content/posts/*.mdx (ADR 0020); this file keeps what the code needs.
 */
export const SOURCE_LINE = "Source: GEO Citation Lab (CC BY 4.0)";

export const PLATFORMS = {
  chatgpt: { label: "ChatGPT", color: "#10a37f" },
  google: { label: "Google AI Overviews", color: "#4285f4" },
  perplexity: { label: "Perplexity", color: "#20808d" },
} as const;

export type PlatformKey = keyof typeof PLATFORMS;
