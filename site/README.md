# site

The public web app: a URL-first GEO page checker and one page per finding. Next.js App Router, TypeScript, Tailwind, deployed on Vercel.

## What is in here

```text
content/posts/*.mdx     the posts; every number is a <Val>/<CI>/<Pct> lookup into public/data (ADR 0020)
app/
  page.tsx              home: headline, composer, chips, post cards, how it works, FAQ
  posts/                index with tag and platform filters; posts/[slug] renders the MDX
  check/                results page (client side, calls /api/check)
  check/report/         printable report, data handed over through sessionStorage, "Download PDF" = print dialog
  site/                 site mode: sitemap plus followed links, checked in the browser, run saved there, overview and per-page rows
  api/check/route.ts    one page: fetch, blockers, measure, compare, checklist, return JSON
  api/site/route.ts     site discovery: sitemap or home links, robots.txt, llms.txt; 25 s cap, same SSRF rules
  platforms/ seo/ length/ formats/ page-types/   one static page per finding
  methodology/ about/
components/
  layout/Container.tsx  Container (content 68ch, wide 1280px, full), 12-column Grid, Section, PageTitle
  cards/                one card anatomy: Card, StatCard, PostCard, ActionCard, IssueCard, InfoCard, Callout, ChartCard (ADR 0019)
  PostLayout.tsx        post page: sticky table of contents, article, right rail with key numbers
  charts/               Recharts and SVG charts
  results/, site/       results page, site mode
app/design/             every token, type style and card in both themes (noindex)
lib/
  features.ts           page metrics, ported from the dataset pipeline
  extract.ts            main-content extraction with Mozilla Readability, presence signals
  safeFetch.ts          outbound fetch with SSRF guards, timeouts, size cap
  ip.ts                 blocked address ranges
  ratelimit.ts          per-address sliding window
  checkPage.ts          the whole page check in one function, shared by both routes
  blockers.ts           the seven technical blocker rules with evidence (ADR 0014)
  robots.ts             robots.txt parser and matcher (RFC 9309)
  crawlers.ts           AI crawler tokens with vendor source and date checked
  checklist.ts          "Blockers: n of 7 found · Data-backed checks: n of 6 passing"
  site.ts               site mode helpers: sitemap, links, discovery limit, worker pool (ADR 0015)
  siteRunner.ts         browser side of site mode: discovery call, then a crawl through /api/check, 3 at a time, following links
  siteStore.ts          the saved site run per host in localStorage, and the site line (counts, no score)
  effects.ts            the measured effects the checker may cite (ADR 0012)
  actions.ts            action point rules: outside the range and a measured effect
  compare.ts            benchmarks lookup, neutral comparison, page type, actions
  unproven.ts           the "might help, not proven" list
  history.ts            check history in localStorage (ADR 0013)
  draft.ts              pasted text or HTML to a document for "Check a draft"
  benchmarks.ts         typed loaders for public/data/*.json
  findings.ts           the five findings' copy
public/data/            copies of data/public/*.json (refreshed by the prebuild step)
tests/                  vitest, with HTML fixtures
scripts/copy-data.mjs   prebuild: copies ../data/public/*.json here
scripts/research/       the research aggregates: stats.ts (bootstrap, OLS, IRLS), aggregates.ts, build.ts (ADR 0021)
```

## Run locally

Node 22.18 or newer.

```bash
cd site \
  && npm install \
  && npm run dev
```

Then open <http://localhost:3000>.

Checks:

```bash
npm run lint \
  && npm run typecheck \
  && npm test \
  && npm run build
```

Screenshots of the home page, two results pages, the report, site mode, a post and the design page, light and dark, at 375, 1280 and 1600 px (needs a running `npm run dev` in another terminal and Playwright's Chromium once):

```bash
npx playwright install chromium \
  && npm run screenshots
```

They land in `site/screenshots/`, which is gitignored. The script prints a warning next to any page that scrolls horizontally.

Rebuild the benchmarks after the R analysis changes (reads `data/processed/geo_features.csv`, writes `data/public/benchmarks.json`):

```bash
npm run build:benchmarks
```

Rebuild the research aggregates (same input, writes eight JSON files to `data/public` and copies them here; about 50 seconds; method in `data/public/README.md`, ADR 0021):

```bash
npm run build:research
```

Optional cross-check of the feature port against the original Python functions (writes `tests/fixtures/expected.json`, which the test suite picks up):

```bash
pip install beautifulsoup4 lxml \
  && python ../scripts/crosscheck_features.py
```

## Deploy to Vercel

1. Import the GitHub repo in Vercel.
2. Set the Root Directory to `site`. Keep "Include source files outside of the Root Directory" on, so the prebuild step can read `../data/public`. If it is off, the committed copies in `public/data` are used.
3. Framework preset: Next.js. Build command: `npm run build`. Node 22.
4. Optional environment variable `NEXT_PUBLIC_SITE_URL` for canonical links.

No database, no secrets. The checker route runs on the Node runtime with a 10 second fetch budget, so the default function timeout is enough.

## Privacy and limits

The checker never stores submitted pages or their content. It fetches, measures in memory, and returns metrics. Rate limits per client address, per serverless instance: 10 page checks per minute, 10 site discoveries per 10 minutes, and 2,000 page checks inside a site run per 10 minutes. A site run stops at 2,000 pages. See `docs/adr/0005`, `docs/adr/0010` and `docs/adr/0015`.

Before a release, re-check the crawler tokens in `lib/crawlers.ts` against each vendor's page and update the `checked` dates (`docs/adr/0014`).
