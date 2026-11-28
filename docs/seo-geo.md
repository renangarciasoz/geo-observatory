# SEO and GEO: what this site does to itself, and why

The site has to pass its own checker and follow what the data says, without tricks: no hidden text, no keyword stuffing, no fake reviews, authors or FAQs, no cloaking. Every change below carries one tag.

- **PROVEN**: backed by a measured number on this site. The link goes to the post or the JSON file.
- **STANDARD**: what the official documentation of a search engine or a web standard says. Verified against the live page on the date shown. If the documentation changed since, the documentation wins and this file gets updated.
- **EXPERIMENT**: no evidence either way. Each one has an expectation, how it is measured, and a review date.

The decisions behind the tags are in [ADR 0022](adr/0022-seo-geo-foundation.md). The phases are the plan from 2026-11-28: 1 technical foundation (this file's first table), 2 content, 3 experiments, 4 measurement.

## Two things the documentation changed under us

Checked on 2026-11-28 on Google's [documentation updates page](https://developers.google.com/search/updates):

1. **FAQ rich results are gone.** Google stopped showing them (changelog, May 2026) and removed the `FAQPage` documentation in June 2026. The plan asked for `FAQPage` markup "only where the FAQ is visible"; the visible FAQ stays on the home page as plain HTML and gets no markup. The validator in `site/lib/jsonld.ts` refuses `FAQPage` so it cannot come back by accident.
2. **llms.txt does nothing for Google Search.** Google added a note to its AI optimization guide in June 2026: the file is not needed for Google Search and does not change visibility or ranking either way. It stays an EXPERIMENT for the other engines (phase 3), with that caveat written next to it.

## Phase 1: technical foundation

| Change | Tag | Where | Source, checked 2026-11-28 |
| --- | --- | --- | --- |
| Every indexable route is server rendered: the HTML carries the h1, the text, the tables and the metadata with JavaScript off. `scripts/nojs-check.mjs` fetches each route like a plain crawler and fails on missing text, more than one h1, no canonical, no `lang="en"`, no JSON-LD, and for posts no `<table>` or `<time>`. | STANDARD and PROVEN | `site/scripts/nojs-check.mjs`, `npm run check:nojs` | Google, [Attribution and factuality in Search generative AI features](https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality): "make sure important information is available in text". Our own data: about three in ten cited pages had no readable text ([unreadable post](../site/content/posts/unreadable.mdx), `unreadable.json`), and the checker's thin-HTML blocker (ADR 0014). |
| Every chart ships its numbers as a real, visible HTML table under the chart (scrolls past eight rows; never `display:none`), a `figcaption` with a one-sentence takeaway, and an `aria-label` on the chart. | STANDARD | `site/components/cards/ChartCard.tsx`, takeaways in `site/components/mdx/charts.tsx` | Same Google page ("available in text"); WAI-ARIA `img` role with a label for the SVG. The first version hid the table in a closed `<details>`, which is `display:none` for crawlers that do not open it. |
| `generateMetadata` on every page: a question-style, unique title; a description; a self-referential canonical; Open Graph `title`, `description`, `url`, `type`, `site_name`, `locale`; Twitter card. The template appends the site name. | STANDARD | `site/lib/siteMeta.ts` (`pageMetadata`), every `app/**/page.tsx` | Google, [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): self-referential `rel=canonical`, absolute URL, in `<head>`. [Open Graph protocol](https://ogp.me/): `og:title`, `og:type`, `og:image`, `og:url` required; `og:description`, `og:site_name`, `og:locale` recommended. |
| One Open Graph image per post, generated at build time with the post's title and its first key number from the data; the site image for every other page. | STANDARD | `site/app/posts/[slug]/opengraph-image.tsx`, `site/app/opengraph-image.tsx` | Open Graph `og:image` required; `og:image:alt` set through the `alt` export. |
| `lang="en"` on the root element. | STANDARD | `site/app/layout.tsx` | HTML standard; Google uses it for language detection along with the content. |
| The public origin defaults to `https://geo-observatory.com` and is set per environment with `NEXT_PUBLIC_SITE_URL`. The first deploy on the real domain had every canonical, the sitemap and robots.txt pointing at the Vercel preview host, which our own checker flagged as "canonical points elsewhere" on all 18 pages and left the sitemap with 0 same-site URLs. | STANDARD (observed with our checker, 2026-11-28) | `site/lib/siteMeta.ts` | Google, [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): a self-referential canonical on the canonical page itself; the Vercel host should redirect to the domain. |
| `/sitemap.xml` with the indexable routes and a real `lastmod`: a post's `updated` date, and for static pages the date of the last commit touching their files. When git is missing or the clone is shallow, the date is left out rather than invented. No `priority` or `changefreq`. | STANDARD | `site/app/sitemap.ts`, `site/lib/lastmod.ts`, `site/lib/routes.ts` | Google, [build a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): "Google uses the `<lastmod>` value if it's consistently and verifiably accurate"; "Google ignores `<priority>` and `<changefreq>`"; absolute URLs. |
| `/robots.txt`: everyone may crawl; `/api/`, `/check`, `/site?` (runs) and `/design` are disallowed; the AI search and user-fetch crawlers from `lib/crawlers.ts` are listed explicitly with the same rules; `Sitemap:` line. Training crawlers are not listed, which means the `*` rule (allow) applies: open question below. | STANDARD | `site/app/robots.ts`, `site/lib/crawlers.ts` | Vendor pages in `lib/crawlers.ts` (OpenAI, Perplexity, Google, Anthropic, all checked 2026-11-28); Google, [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) for the `Sitemap:` line. |
| Results pages are `noindex` (`/check`, `/check/report`, `/site` with a query string, `/design`): their content belongs to the page being checked. The `/site` landing page is indexable. Done with the robots meta tag, not robots.txt, because a page disallowed in robots.txt cannot carry a noindex. | STANDARD | `pageMetadata({ noindex })` in those pages | Google, [robots meta tag](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag): `noindex`, and "if a page is disallowed from crawling through the robots.txt file, then any information about indexing or serving rules will not be found". |
| JSON-LD: `WebSite` with the author on the home page; `Article` on every post with `headline`, `datePublished`, `dateModified`, `author` as a `Person` with a `url` and `sameAs`; `BreadcrumbList` on posts, methodology, about and site check, mirroring a visible breadcrumb; `Dataset` on the methodology page with `license` CC BY 4.0, `creator` GEO Citation Lab, `isBasedOn`, `citation` (the paper), `variableMeasured`, and one `DataDownload` per public JSON file; `Person` on the about page. No `FAQPage` (removed by Google, see above). A validator with the required properties from the documentation runs in `tests/jsonld.test.ts`. | STANDARD | `site/lib/jsonld.ts`, `site/components/JsonLd.tsx` | Google: [Article](https://developers.google.com/search/docs/appearance/structured-data/article) (author `Person` with `url`, ISO 8601 dates), [Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) (`position`, `name`, `item` except on the last), [Dataset](https://developers.google.com/search/docs/appearance/structured-data/dataset) (`name`, `description` required; `license`, `creator`, `isBasedOn`, `distribution.contentUrl`), [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization) (home or about page only). |
| Author line on every post ("By Renan Garcia", linking to the about page), published and updated dates in `<time datetime>`, data source and license under the sources. The about page is the author page. | STANDARD | `site/components/PostLayout.tsx`, `site/app/about/page.tsx` | Google, [gen-AI attribution](https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality): "clear sourcing and background about the author or your site (for example, through author pages or an About page)"; "avoid changing a page's date unless the content has substantially changed". |
| Core Web Vitals: fonts self-hosted by `next/font` with `display: swap`; every chart is server-rendered SVG or HTML with an intrinsic aspect ratio, so nothing shifts or waits for JavaScript; no third-party scripts; images are inline SVG. | STANDARD | `site/app/layout.tsx`, `site/components/charts/*` | web.dev, [Web Vitals](https://web.dev/articles/vitals): LCP 2.5 s, INP 200 ms, CLS 0.1 at the 75th percentile. |
| Two font files instead of three, and the display font as a static 600 weight instead of a two-axis variable file (121 KB). The mono font is the system one. | PROVEN (our own measurement) | `site/app/layout.tsx`, `site/app/globals.css` | Lighthouse CI run of 2026-11-28 on `/posts/length`, mobile: LCP 4.0 s with FCP 0.9 s, three preloaded fonts totalling 263 KB on the critical path. Thresholds from web.dev as above. |
| Recharts removed. The three charts that used it (platforms, Domain Rating, length curve) are now server-rendered bars and SVG, with direct labels and a legend; nothing to hydrate. | PROVEN (our own measurement) | `site/components/charts/PlatformChart.tsx`, `SeoChart.tsx`, `LengthChart.tsx` | Same Lighthouse run: a 110 KB chart chunk with 53% unused, and the chart painted only after hydration at 4.4 s. |
| Pages that read the query string stay static where their metadata matters: `/site` has static metadata, and runs (`/site?domain=...`) are kept out of indexes by the canonical and the robots.txt disallow on `/site?`. | STANDARD (observed) | `site/app/site/page.tsx` | Lighthouse CI run of 2026-11-28: `/site` scored SEO 0.91, "Document does not have a meta description", because a page that reads `searchParams` is dynamic and Next.js 15 streams its metadata into `<body>`; Lighthouse's audit looks in `<head>` only. |
| Lighthouse CI budgets: performance 0.9, SEO 1.0, accessibility 0.95, best practices 0.95, on the home page, a post, the methodology page and the site check, mobile emulation, two runs. | STANDARD | `site/lighthouserc.json`, `npm run lhci` | [Lighthouse CI configuration](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md): `assertions` with `categories:<name>` and `minScore`. The thresholds are the plan's, not Google's. |
| Semantic HTML: one h1 per page, `<article>` for posts, `<nav>` with labels, `<time datetime>` for dates, `<figure>` and `<figcaption>` for charts, decorative SVG `aria-hidden`, the hero illustration with a `role="img"` label. | STANDARD | pages and components | HTML standard; checked by `nojs-check.mjs` (h1 count, `<time>`). |
| Clean URLs with no trailing slash (Next.js default, kept), permanent redirects from the five old finding URLs to `/posts/<slug>`. Next.js emits 308 for `permanent: true`; Google treats 301 and 308 the same. A real 404 page with links, status 404, no redirect to the home page. | STANDARD | `site/next.config.ts`, `site/app/not-found.tsx` | Google, [redirects](https://developers.google.com/search/docs/crawling-indexing/301-redirects): "`HTTP 301` and `HTTP 308`" are both permanent. Google's updates page, 2026-11-27: avoid "redirecting 404 pages to your home page". |
| No orphan pages: every static route is linked from the header, the footer or the home page, and every post from the posts index. A test reads the components and fails otherwise. | STANDARD | `site/tests/routes.test.ts`, `site/components/SiteFooter.tsx` | Google, [sitemaps overview and crawling basics](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview): pages are found through links and sitemaps. |
| Home page: the dataset's headline counts and the three platforms as cards with numbers read from `dataset_overview.json` and `platform_summary.json`, the posts, how a check works, a developers card listing every JSON file at its stable URL with the license, an "about the data" card, the FAQ. | PROVEN for the numbers; STANDARD for the structure | `site/app/page.tsx` | Numbers: `dataset_overview.json`, `platform_summary.json`. Structure: the same Google attribution page (sourcing, about, text). |

### Open question: training crawlers in robots.txt

`GPTBot` (OpenAI), `ClaudeBot` (Anthropic) and `Google-Extended` (Google) collect pages for model training. Each vendor says a disallow does not change whether the page is cited or shown in search (sources and dates in `site/lib/crawlers.ts`). Today robots.txt does not name them, so the `*` rule applies and they are allowed. The owner decides; nothing is changed until then.

- Allow: more chance the text ends up in training data, which may or may not matter for answers given without retrieval. No measured effect in our data (the dataset has no training signal).
- Block: no effect on citations per the vendors; a statement of intent.

### Validation before and after a deploy

Paste these into Google's [Rich Results Test](https://search.google.com/test/rich-results) and the [Schema Markup Validator](https://validator.schema.org/):

- `/` (WebSite)
- `/posts/length` (Article, BreadcrumbList)
- `/methodology` (Dataset, BreadcrumbList)
- `/about` (Person, BreadcrumbList)

Locally, after `npm run build && npm start`:

```bash
npm run check:nojs \
  && npm run lhci
```

## Phase 2: content (in progress)

The target is the site's own readiness score (ADR 0023): every content page at 100, which means 2,000 words or more of real content, a definition and a comparison, and no blocker. `npm run self-check -- https://geo-observatory.com` prints the score per page. The first run on 2026-11-28 gave a site score of 72 over 15 content pages: posts between 859 and 1,078 words, seven without a comparison.

| Change | Tag | Status, 2026-11-28 |
| --- | --- | --- |
| Each post opens with a one-paragraph definition of its subject that carries the key number ("Page length is...", "Domain Rating is..."). | PROVEN: a definition is worth its coefficient at a fixed length (`format_effects.json`, [formats post](../site/content/posts/formats.mdx)). | Done for all twelve posts. |
| Each post expanded past 2,000 words with sections that exist in the data: band by band per platform, the same comparison inside one answer, by industry, type by type, what the checker does with the finding, how the counts are made, terms used. No padding: every added paragraph carries numbers read from the public tables, and a test fails on a typed figure. | PROVEN: the length curve and the plateau rule (`length_curve.json`, [length post](../site/content/posts/length.mdx)). | Done for all twelve posts (1,700 to 2,200 words each by a rough count of the prose; the checker counts the chart tables and sources on top). The home page got a twelve-paragraph digest with every number read from the tables, plus "how to read a result" and "how to read the score". The methodology page got sections on site runs, how the numbers stay honest, and reuse. |
| An explicit comparison in every post, in the dataset's own words ("compared to", "versus"), where the data compares two things. | PROVEN: a comparison is worth its coefficient (`format_effects.json`). | Done for all twelve. |
| Reader-facing text names no files, paths or decision records. Table names appear as plain words ("the length curve", "the model summary"); file names stay in the download list on the methodology page and in the repository documentation. | STANDARD (editorial) | Done across posts, cards, the checker and the methodology page. |
| A glossary page with anchors, linked from the footer, the home page and the posts' terms sections. The about page and the glossary are reference pages: checked for blockers, not scored (`site/lib/pageKinds.ts`). | STANDARD (editorial) | Done: `/glossary`. |
| Headings density near the top-source median (`page_types.json`); key numbers kept, decorative stats cut. | PROVEN | Partly: every post has "terms used", "what we can't say" and a methods section as headings; density not measured yet. Next self-check run tells. |

## Phase 3: experiments (planned)

| Experiment | Expectation | Measure | Review |
| --- | --- | --- | --- |
| `/llms.txt` and `/llms-full.txt` | No effect on Google (its documentation says so, June 2026). Unknown for the other engines. | Citation tracking routine (phase 4) | 2027-02-28 |
| Markdown version of each post at `/posts/<slug>.md` with `<link rel="alternate" type="text/markdown">` | Unknown; a plain-text copy for agents that ask for it | Server logs for `.md` requests from AI user agents | 2027-02-28 |
| IndexNow ping on deploy | Faster Bing indexing, if Bing's documentation still supports it when implemented | Bing Webmaster Tools | 2027-02-28 |
| Stable JSON URLs with CORS, README and license | Reuse by others | Referrers and GitHub issues | 2027-02-28 |

## Phase 4: measure (planned)

CI on GitHub Actions: the no-JS check and the JSON-LD tests against the built site, Lighthouse CI with the budgets above, a broken-link check, the checker's own blockers at zero on every post. Privacy-friendly analytics with AI referrers as their own channel. `docs/citation-tracking.md` with twenty target questions and a monthly manual routine. `docs/launch.md` for the off-site steps.
