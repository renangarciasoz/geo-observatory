/**
 * One place for the site's identity and per-page metadata (docs/seo-geo.md,
 * ADR 0022). Every page calls pageMetadata() so titles, descriptions,
 * canonical URLs and Open Graph tags follow one shape.
 *
 * Open Graph images come from the file convention (app/opengraph-image.tsx
 * and app/posts/[slug]/opengraph-image.tsx), so they are not set here.
 */
import type { Metadata } from "next";
import productionHosts from "./productionHosts.json";

/**
 * The public origin: the host the site is actually served on, www included,
 * because the canonical, the sitemap and robots.txt must name that host and
 * no other. Set NEXT_PUBLIC_SITE_URL in each environment; the default is the
 * production host so a missing variable never points canonicals at a preview
 * host or at the bare domain, which redirects to www.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.geo-observatory.com").replace(/\/$/, "");

/**
 * The hosts a production build may name. For a few days before 2026-11-30 the
 * production variable held "https://www.geo-observability.com", a typo for a
 * domain nobody owns, and every canonical, the sitemap, the robots.txt
 * Sitemap line and og:image pointed at it (docs/search-console.md). The list
 * lives in a JSON file so scripts/origin-check.mjs reads the same one.
 */
export const PRODUCTION_HOSTS: string[] = productionHosts;

/**
 * Fails a production build whose origin names any other host. Only the
 * production environment is checked (Vercel sets VERCEL_ENV), so previews keep
 * their own host and local builds run without the variable.
 */
export function assertProductionOrigin(origin: string = SITE_URL, env: string | undefined = process.env.VERCEL_ENV): void {
  if (env !== "production") return;
  let host = "";
  try {
    host = new URL(origin).hostname;
  } catch {
    throw new Error(`NEXT_PUBLIC_SITE_URL is not a URL: "${origin}". Set it to https://${PRODUCTION_HOSTS[0]} in the Vercel production environment and redeploy.`);
  }
  if (!PRODUCTION_HOSTS.includes(host)) {
    throw new Error(
      `NEXT_PUBLIC_SITE_URL names "${host}", which is not a production host (${PRODUCTION_HOSTS.join(", ")}). Every canonical, the sitemap, robots.txt and og:image would point there. Fix NEXT_PUBLIC_SITE_URL in the Vercel production environment and redeploy.`,
    );
  }
}

if (typeof window === "undefined") assertProductionOrigin();
export const SITE_NAME = "geo-observatory";
export const SITE_TAGLINE = "Will AI answers lean on your page?";
export const SITE_DESCRIPTION =
  "Check a URL, or a whole site, against what the pages ChatGPT, Google AI Overviews and Perplexity actually relied on have in common. Measured on a public dataset of AI citations; nothing stored.";

export const AUTHOR = {
  name: "Renan Garcia",
  /** The about page is the author page (Google's Article guidance recommends a URL that identifies the author). */
  path: "/about",
  sameAs: ["https://github.com/renangarciasoz"],
};

export const REPO_URL = "https://github.com/renangarciasoz/geo-observatory";

/**
 * The benchmark's user-agent token and the string the harness sends on every
 * request (docs/benchmark/design.md). It links to the transparency page so a
 * site owner who sees it in a log can read what the agent does and opt out.
 */
export const BENCHMARK_TOKEN = "geo-observatory-benchmark";
export const BENCHMARK_USER_AGENT = `${BENCHMARK_TOKEN}/0.1 (+https://www.geo-observatory.com/benchmark)`;

/**
 * Where a site owner writes to opt out or ask about the study: an issue on
 * the project repository, through the opt-out template
 * (.github/ISSUE_TEMPLATE/benchmark-opt-out.yml), which asks only for the
 * domain. Public and watched. Not a work address.
 */
export const BENCHMARK_CONTACT = {
  label: "To opt out or ask a question",
  text: "open an opt-out issue on the project repository",
  href: `${REPO_URL}/issues/new?template=benchmark-opt-out.yml`,
};
export const DATA_URL = "https://github.com/yaojingang/GEOLab";
export const DATA_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
export const PAPER_URL = "https://arxiv.org/abs/2604.25707";

export function absolute(path: string): string {
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** The markdown twin of an indexable page: the page's path with .md, the home page at /index.md (lib/markdown.ts, the rewrites in next.config.ts). */
export function markdownPath(path: string): string {
  return path === "/" ? "/index.md" : `${path.replace(/\/$/, "")}.md`;
}

interface PageMeta {
  /** Question-style, unique per page; the layout appends " | geo-observatory". */
  title: string;
  description: string;
  /** Route path, e.g. "/posts/length". Becomes the canonical URL. */
  path: string;
  type?: "website" | "article";
  /** ISO dates for articles. */
  published?: string;
  modified?: string;
  tags?: string[];
  /** Results pages and the design page: never indexed. */
  noindex?: boolean;
}

export function pageMetadata(m: PageMeta): Metadata {
  const url = absolute(m.path);
  const base: Metadata = {
    title: m.title,
    description: m.description,
    // Every indexable page has a markdown twin, declared with a link relation (the llms.txt convention; ADR 0027's markdown audit).
    alternates: { canonical: url, ...(m.noindex ? {} : { types: { "text/markdown": absolute(markdownPath(m.path)) } }) },
    openGraph: {
      title: m.title,
      description: m.description,
      url,
      siteName: SITE_NAME,
      locale: "en_US",
      type: m.type ?? "website",
      ...(m.type === "article"
        ? {
            publishedTime: m.published,
            modifiedTime: m.modified,
            authors: [absolute(AUTHOR.path)],
            tags: m.tags,
          }
        : {}),
    },
    twitter: { card: "summary_large_image", title: m.title, description: m.description },
  };
  if (m.noindex) base.robots = { index: false, follow: true };
  return base;
}
