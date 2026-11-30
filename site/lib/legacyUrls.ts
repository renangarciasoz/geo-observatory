/**
 * Every URL this site ever published, and what it must answer today: 200 or
 * a permanent redirect, never 404 (ADR 0026, docs/search-console.md). A URL
 * that was ever linked, listed in a sitemap or seen by Search Console goes
 * here with the date it existed. tests/legacyUrls.test.ts checks the list
 * against the routes and redirects in the code; scripts/url-check.mjs fetches
 * each one against a running site.
 *
 * Host-level history is not in this list. Before 2026-11-28 the canonical
 * URLs named the Vercel preview host and then the bare domain; the bare
 * domain redirects to www at the platform, which the live check verifies
 * when it runs against production.
 */
export interface LegacyUrl {
  /** Path with query string when one was published. */
  path: string;
  /** 200 for a page that still exists, 308 for a permanent redirect. */
  status: 200 | 308;
  /** Where a redirect must land. */
  to?: string;
  /** When the URL was live in this form. */
  since: string;
  until?: string;
  why: string;
}

const OLD_FINDINGS = ["platforms", "seo", "length", "formats", "page-types"];

export const LEGACY_URLS: LegacyUrl[] = [
  ...OLD_FINDINGS.map(
    (slug): LegacyUrl => ({
      path: `/${slug}`,
      status: 308,
      to: `/posts/${slug}`,
      since: "2026-11-27",
      until: "2026-11-28",
      why: "The five original finding pages, moved under /posts (ADR 0020). Redirects in next.config.ts.",
    }),
  ),
  { path: "/posts/people-and-agents", status: 308, to: "/posts/how-agents-read-your-site", since: "2026-11-30", until: "2026-11-30", why: "An explainer merged into the one on how agents read pages, which now carries its sections (2026-11-30)." },
  { path: "/posts/what-the-checker-cannot-tell-you", status: 308, to: "/posts/webmcp-and-declaring-actions", since: "2026-11-30", until: "2026-11-30", why: "An explainer merged into the one on declaring actions, which now carries its boundaries section (2026-11-30)." },
  { path: "/", status: 200, since: "2026-11-27", why: "Home page, the first URL ever published." },
  { path: "/llms.txt", status: 200, since: "2026-11-30", why: "The llms.txt file, an experiment (docs/seo-geo.md)." },
  { path: "/llms-full.txt", status: 200, since: "2026-11-30", why: "The full text of every post as markdown." },
  { path: "/openapi.json", status: 200, since: "2026-11-30", why: "The OpenAPI description of the check API." },
  { path: "/index.md", status: 200, since: "2026-11-30", why: "The home page's markdown twin." },
  { path: "/posts/length.md", status: 200, since: "2026-11-30", why: "A post's markdown twin; every post and static page has one." },
  { path: "/methodology.md", status: 200, since: "2026-11-30", why: "A static page's markdown twin." },
  { path: "/posts", status: 200, since: "2026-11-28", why: "Posts index, the one URL every filter now resolves to." },
  { path: "/posts?tag=length", status: 200, since: "2026-11-28", until: "2026-11-30", why: "Tag filter as a query string, linked from every post's tag chips (37 tags). Now a fragment; the query form still answers 200 with the canonical on /posts." },
  { path: "/posts?platform=chatgpt", status: 200, since: "2026-11-28", until: "2026-11-30", why: "Platform filter as a query string; same handling as the tag form." },
  { path: "/methodology", status: 200, since: "2026-11-27", why: "Methodology page, linked from every post's sources." },
  { path: "/about", status: 200, since: "2026-11-27", why: "About page, also the author page named in every post's structured data." },
  { path: "/glossary", status: 200, since: "2026-11-28", why: "Glossary page with anchors linked from posts and the home page." },
  { path: "/benchmark", status: 200, since: "2026-11-30", why: "Benchmark transparency page, linked from the harness user-agent." },
  { path: "/site", status: 200, since: "2026-11-28", why: "Site check landing page." },
  { path: "/site?domain=example.com", status: 200, since: "2026-11-28", why: "A site run; noindex with the canonical on /site." },
  { path: "/check", status: 200, since: "2026-11-27", why: "Results page; noindex." },
  { path: "/check?url=https%3A%2F%2Fexample.com%2F", status: 200, since: "2026-11-27", why: "A result; noindex with the canonical on /check." },
  { path: "/check/report", status: 200, since: "2026-11-28", why: "Printable report; noindex." },
  { path: "/design", status: 200, since: "2026-11-28", why: "Design system page; noindex, nofollow." },
  { path: "/sitemap.xml", status: 200, since: "2026-11-28", why: "Sitemap submitted to Search Console." },
  { path: "/robots.txt", status: 200, since: "2026-11-28", why: "Robots file with the sitemap line." },
  { path: "/opengraph-image", status: 200, since: "2026-11-28", why: "Site Open Graph image." },
  { path: "/posts/length/opengraph-image", status: 200, since: "2026-11-28", why: "A post's Open Graph image." },
  { path: "/data/dataset_overview.json", status: 200, since: "2026-11-28", why: "A public data file at its stable URL." },
];

/** Paths that were never published before they existed: no redirect was ever needed for them. They exist as real routes since 2026-11-30 (above). */
export const NEVER_PUBLISHED = ["/llms.txt", "/llms-full.txt", "/posts/length.md"];
