/**
 * Content pages against utility pages (ADR 0023). A privacy policy, a
 * contact page, an about page, a glossary or a blog index is not something an
 * AI answer cites for its substance, so asking it for a comparison or 2,000
 * words is noise. These
 * pages are still checked for blockers (a 404 is a 404) and still listed,
 * but they stay out of the site score and the data-backed check counts.
 *
 * This is a path rule, not a finding from the dataset: the dataset has no
 * page-kind label. The patterns are listed here so anyone can read them,
 * and the page says which rule matched.
 */
export type PageKind = "content" | "utility";

const UTILITY_SEGMENTS = [
  "benchmark",
  "privacy",
  "privacy-policy",
  "terms",
  "terms-conditions",
  "terms-of-service",
  "terms-of-use",
  "conditions",
  "cookie",
  "cookies",
  "cookie-policy",
  "legal",
  "disclaimer",
  "disclaimers",
  "disclosure",
  "disclosures",
  "ccpa",
  "ccpa-request",
  "ccpa-delete",
  "ccpa-donotshare",
  "gdpr",
  "do-not-sell",
  "do-not-sell-my-personal-information",
  "opt-out",
  "unsubscribe",
  "contact",
  "contact-us",
  "about",
  "about-us",
  "glossary",
  "login",
  "log-in",
  "signin",
  "sign-in",
  "signup",
  "sign-up",
  "register",
  "account",
  "my-account",
  "cart",
  "checkout",
  "search",
  "sitemap",
  "feed",
  "rss",
  "tag",
  "tags",
  "category",
  "categories",
  "author",
  "authors",
  "admin",
  "wp-admin",
  "wp-login.php",
  "credit-authorization",
  "lending-policy",
  "accessibility",
  "404",
];

/** A single segment that is an index of other pages, not a page in itself. */
const INDEX_SEGMENTS = ["blog", "posts", "news", "articles", "resources", "archive", "archives", "site", "check", "design"];

export function pageKind(url: string): { kind: PageKind; reason: string | null } {
  let path: string;
  try {
    path = new URL(url).pathname.toLowerCase();
  } catch {
    return { kind: "content", reason: null };
  }
  const segments = path.split("/").filter(Boolean);
  if (segments.length === 0) return { kind: "content", reason: null };
  for (const s of segments) {
    if (UTILITY_SEGMENTS.includes(s)) return { kind: "utility", reason: `path contains "${s}"` };
    if (/^page$/.test(s) || /^page-\d+$/.test(s)) return { kind: "utility", reason: "pagination" };
  }
  if (segments.length === 1 && INDEX_SEGMENTS.includes(segments[0])) return { kind: "utility", reason: `"${segments[0]}" is an index page` };
  return { kind: "content", reason: null };
}
