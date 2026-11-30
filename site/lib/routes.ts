/**
 * The site's public routes in one list, so the sitemap, the no-JS check and
 * the orphan-page test agree. Posts are added from content/posts at build
 * time. Results pages (/check, /check/report, /site with a query) and /design
 * are noindex and not listed. URLs that existed before and must keep
 * answering are in lib/legacyUrls.ts (ADR 0026).
 */
export interface StaticRoute {
  path: string;
  /** Files whose last commit dates the page, relative to the site folder. */
  files: string[];
  /** Text the server-rendered HTML must contain (the no-JS check). */
  expect: string;
}

export const STATIC_ROUTES: StaticRoute[] = [
  { path: "/", files: ["app/page.tsx", "public/data/dataset_overview.json"], expect: "Will AI answers lean on your page?" },
  { path: "/posts", files: ["app/posts/page.tsx", "content/posts"], expect: "Posts" },
  { path: "/methodology", files: ["app/methodology/page.tsx"], expect: "How influence is measured" },
  { path: "/about", files: ["app/about/page.tsx"], expect: "Renan Garcia" },
  { path: "/glossary", files: ["app/glossary/page.tsx"], expect: "Influence percentile" },
  { path: "/benchmark", files: ["app/benchmark/page.tsx", "lib/siteMeta.ts"], expect: "It never submits a form" },
  { path: "/site", files: ["app/site/page.tsx", "components/site/SiteClient.tsx"], expect: "Check a whole site" },
];
