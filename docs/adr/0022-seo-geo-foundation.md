# 0022. SEO and GEO foundation: tagged changes, no tricks

## Status

Accepted, 2026-11-28

## Context

The site teaches what the data says about pages that AI answers rely on. It should pass its own checker and follow the same evidence, and it should be findable by classic search engines. Both goals attract folklore: hidden text, FAQ blocks for the markup alone, invented dates, "AI-friendly" files with no measured effect. The owner asked for every change to be tagged by its evidence and documented in one place.

## Decision

- Every SEO or GEO change is recorded in `docs/seo-geo.md` with one of three tags: PROVEN (a measured number on this site, linked), STANDARD (official documentation, verified on a date, link kept), EXPERIMENT (expectation, measure, review date). A change without a tag is not made.
- STANDARD items follow the documentation as it reads on the day. Two items changed while this was written: Google removed FAQ rich results (May 2026) and their documentation (June 2026), so no `FAQPage` markup; and Google states llms.txt has no effect on Google Search (June 2026), so it stays an experiment for the other engines only.
- Structured data is JSON-LD built by `site/lib/jsonld.ts`, validated in tests against the required properties in Google's documentation, and only describes what the page shows: `WebSite`, `Article` with author and dates, `BreadcrumbList` next to a visible breadcrumb, `Dataset` on the page that lists the files, `Person` on the about page.
- Every chart's numbers are a visible HTML table in the page, not a toggle. Every figure has a one-sentence takeaway in its `figcaption`.
- Sitemap dates are real or absent: a post's `updated` date, or the last git commit touching a static page's files; nothing when git cannot say.
- Results pages are `noindex` through the robots meta tag, and robots.txt disallows only the API and the query-string runs, so the noindex can be read. Training crawlers are not blocked or allowed by name until the owner decides; the open question is in `docs/seo-geo.md`.
- Permanent redirects stay as Next.js emits them (308); Google documents 301 and 308 as equivalent.
- Budgets: Lighthouse CI with performance 0.9, SEO 1.0, accessibility 0.95, best practices 0.95. `scripts/nojs-check.mjs` verifies server rendering, one h1, canonical, language, JSON-LD, tables and dates on every indexable route.

## Consequences

- `docs/seo-geo.md` is the single list to review before a release; the dates on STANDARD rows say when each was last checked against the documentation.
- The home page shows numbers from `dataset_overview.json` and `platform_summary.json` and links every public JSON file, so it is both the landing page and the index of what the site publishes.
- Tests: `tests/jsonld.test.ts` (builders and validator), `tests/routes.test.ts` (no orphan pages, noindex routes out of the sitemap), `tests/posts.test.ts` (published and updated dates).
- Lighthouse CI and the no-JS check need a built, running site, so they run on the owner's machine and, in phase 4, in CI.
