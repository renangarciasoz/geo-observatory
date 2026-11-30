/**
 * One place for the site's identity and per-page metadata (docs/seo-geo.md,
 * ADR 0022). Every page calls pageMetadata() so titles, descriptions,
 * canonical URLs and Open Graph tags follow one shape.
 *
 * Open Graph images come from the file convention (app/opengraph-image.tsx
 * and app/posts/[slug]/opengraph-image.tsx), so they are not set here.
 */
import type { Metadata } from "next";

/**
 * The public origin: the host the site is actually served on, www included,
 * because the canonical, the sitemap and robots.txt must name that host and
 * no other. Set NEXT_PUBLIC_SITE_URL in each environment; the default is the
 * production host so a missing variable never points canonicals at a preview
 * host or at the bare domain, which redirects to www.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.geo-observatory.com").replace(/\/$/, "");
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
    alternates: { canonical: url },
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
