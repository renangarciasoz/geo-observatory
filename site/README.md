# site

The public web app: a URL-first GEO page checker and one page per finding. Next.js App Router, TypeScript, Tailwind, deployed on Vercel.

## What is in here

```text
content/posts/*.mdx     the posts; every number is a <Val>/<CI>/<Pct> lookup into public/data (ADR 0020)
app/
  layout.tsx            fonts (self-hosted, display swap), default metadata, header and footer
  page.tsx              home: headline, composer, data counts and platforms from the JSON, post cards, how it works, developers and data cards, FAQ
  posts/                index with tag and platform filters; posts/[slug] renders the MDX with Article and breadcrumb JSON-LD
  posts/[slug]/opengraph-image.tsx   one Open Graph image per post with its first key number
  check/                results page (client side, calls /api/check), noindex
  check/report/         printable report, data handed over through sessionStorage, "Download PDF" = print dialog
  site/                 site mode: sitemap plus followed links, checked in the browser, run saved there, overview and per-page rows
  api/check/route.ts    one page: fetch, blockers, measure, compare, checklist, return JSON
  api/site/route.ts     site discovery: sitemap or home links, robots.txt, llms.txt; 25 s cap, same SSRF rules
  methodology/          method, the published tables, the readiness score, site runs, reuse; Dataset JSON-LD
  about/                author page, attribution, privacy (a utility page: checked, not scored)
  glossary/             every term in a sentence or two, with anchors (a utility page)
  sitemap.ts robots.ts  generated from lib/routes.ts, lib/posts.ts and lib/crawlers.ts
  not-found.tsx         the 404 page
  opengraph-image.tsx   the site's Open Graph image
components/
  JsonLd.tsx            <script type="application/ld+json"> per document
  layout/Container.tsx  Container (content 68ch, wide 1280px, full), 12-column Grid, Section, PageTitle
  cards/                one card anatomy: Card, StatCard, PostCard, ActionCard, IssueCard, InfoCard, Callout, ChartCard (ADR 0019)
  PostLayout.tsx        post page: sticky table of contents, article, right rail with key numbers
  charts/               server-rendered SVG and HTML charts (no chart library)
  site/SiteOverview.tsx the whole-site panel: site score and distribution, status bar, counts, medians against the top sources, issues by pages affected
  site/SiteForm.tsx     the site-check form, server rendered (no useSearchParams, so it is in the static HTML)
  results/, site/       results page, site mode
  results/PeopleTab.tsx the People tab: rules by criterion with evidence, the automation caveat, "What this doesn't check"; the rule card and tree preview components
  results/AgentsTab.tsx the Agents tab: the tree first ("What an agent sees", controls-only toggle, unnamed controls marked), then Read, Act, Declare with the tally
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
  score.ts              the readiness score, 0 to 100, weights = the measured effects up to the plateau, a blocker gates it to 0 (ADR 0023)
  pageKinds.ts          content vs utility pages by path rule (privacy, contact, index); utility pages stay out of the site score
  a11y/                 accessibility for people (ADR 0024, docs/accessibility.md), never in the score:
    criteria.ts         WCAG 2.2 A and AA criteria with Understanding links; axe tag to criterion
    aria.ts             WAI-ARIA 1.2 roles and attributes, implicit roles, what counts as interactive
    accname.ts          the accessible name from markup, in accname order
    rules.ts            the 16 static rules with fixture-backed tests, and the 6 rendered rules' metadata
    agents.ts           the Agents rules: Read 4, Act 9, Declare 5, the tally "Read n of 4 · Act n of 9 · Declare n of 5"
    probes.ts           the six well-known probes behind Declare (MCP drafts, A2A card, OpenAPI, the page's .md twin), host cache
    tree.ts             the approximate accessibility tree (roles and names, no CSS or script; ADR 0025)
    notChecked.ts       the criteria no rule covers, with the reason, for "What this doesn't check"
    summary.ts          counts and the per-page summary a site run keeps (browser-safe)
    index.ts            a11yReport(html): the whole report, server side (linkedom)
  questionTypes.ts      the dataset's question types, same regexes as the pipeline, for the "your question" card
scripts/self-check.mjs  the checker against every page of a deployed copy, with the site score (npm run self-check -- <url>)
scripts/a11y-check.mjs  one page's People and Agents checks: static from the checker, rendered in Playwright (npm run a11y -- <url> --render)
scripts/mcp-local.mjs   the local MCP server: check_accessibility and get_accessibility_tree over stdio (npm run mcp; docs/mcp.md)
scripts/lib/render.mjs  the browser side shared by both: Chromium with the SSRF rules, axe-core, focus and reflow tests, the aria snapshot, WebMCP after load
scripts/lib/checker.mjs calls the running checker (BASE_URL) and merges the browser run into its results
  site.ts               site mode, server side: link extraction with linkedom, re-exports the pure helpers (ADR 0015)
  siteUrls.ts           site mode helpers safe for the browser: sitemap parsing, URL filters, limits, worker pool
  siteRunner.ts         browser side of site mode: discovery call, then a crawl through /api/check, 3 at a time, following links
  siteStore.ts          the saved site run per host in localStorage, and the site line (counts, no score)
  effects.ts            the measured effects the checker may cite (ADR 0012)
  actions.ts            action point rules: outside the range and a measured effect
  compare.ts            benchmarks lookup, neutral comparison, page type, actions
  unproven.ts           the "might help, not proven" list
  history.ts            check history in localStorage (ADR 0013)
  draft.ts              pasted text or HTML to a document for "Check a draft"
  benchmarks.ts         typed loaders for public/data/*.json
  data.ts               path accessor over every public JSON, used by the posts
  dataFiles.ts          one line per public file, for the Dataset markup, the methodology page and the home page
  findings.ts           platform labels and colours, the source line
  mdx.tsx               compiles a post body with @mdx-js/mdx (ADR 0020)
  posts.ts              reads content/posts: frontmatter (published, updated, sources), body, table of contents
  siteMeta.ts           site identity and pageMetadata(): title, description, canonical, Open Graph, noindex
  jsonld.ts             JSON-LD builders (WebSite, Article, BreadcrumbList, Dataset, Person) and a validator (ADR 0022)
  lastmod.ts            real last-modified dates from git for the sitemap, or none
  routes.ts             the static routes, shared by the sitemap, the no-JS check and the orphan test
public/data/            copies of data/public/*.json (refreshed by the prebuild step), served at /data/<file>.json
tests/                  vitest, with HTML fixtures; jsonld.test.ts and routes.test.ts guard the SEO foundation
scripts/copy-data.mjs   prebuild: copies ../data/public/*.json here
scripts/nojs-check.mjs  fetches every indexable route like a plain crawler and checks the HTML (npm run check:nojs)
scripts/research/       the research aggregates: stats.ts (bootstrap, OLS, IRLS), aggregates.ts, build.ts (ADR 0021)
lighthouserc.json       Lighthouse CI budgets: performance 0.9, SEO 1.0, accessibility 0.95, best practices 0.95 (npm run lhci)
```

What the site does for search engines and AI answers, with the evidence behind each change, is in `../docs/seo-geo.md`.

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

Two checks that need a built site running in another terminal (`npm run build && npm start`): the no-JS check reads every indexable route as a plain crawler and fails on missing text, more than one h1, no canonical, no JSON-LD, or a post without its tables; Lighthouse CI asserts the budgets in `lighthouserc.json` on four pages with mobile emulation.

```bash
npm run check:nojs \
  && npm run lhci
```

The site's own checker against a deployed copy (the checker refuses private addresses, so it needs a public URL): every page's readiness score, blockers and failing checks, and the site score over the content pages. Exit code 1 until every content page scores 100 with no blocker.

```bash
npm run self-check -- https://www.geo-observatory.com
```

One page's accessibility checks for people and for agents (`docs/accessibility.md`): the static rules come from the running checker (`BASE_URL`, default the production site), and `--render` adds, in Playwright's Chromium on your machine, axe-core and the focus, obscured and reflow tests, the Act and Declare rules on the DOM after JavaScript, the computed tree and WebMCP after load. Exit code 1 on any failing rule.

```bash
npm run a11y -- https://www.geo-observatory.com/posts/length --render
```

The same checks as MCP tools for a coding agent (`docs/mcp.md`): `npm run mcp` starts the local server over stdio; `check_accessibility` and `get_accessibility_tree`.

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
4. Set `NEXT_PUBLIC_SITE_URL` to the host the site is served on, exactly (`https://www.geo-observatory.com`, no trailing slash), in the production environment, and redeploy after changing it: the value is baked in at build time. Canonical links, Open Graph URLs, the sitemap, robots.txt and the JSON-LD all use it, and every one of them must name the served host: a canonical on the bare domain while the site answers on `www` is "canonical points elsewhere" on every page, and a sitemap listing another host is refused by Search Console. The code defaults to the production host so a missing variable never points at a preview host. In the Vercel domain settings, keep one host primary and the others redirecting to it.
5. Vercel clones are shallow, so static pages go into the sitemap without a `lastmod`; posts keep their `updated` date. A full clone gets dates for every page.

No database, no secrets. The checker route runs on the Node runtime with a 10 second fetch budget, so the default function timeout is enough.

## Privacy and limits

The checker never stores submitted pages or their content. It fetches, measures in memory, and returns metrics. Rate limits per client address, per serverless instance: 10 page checks per minute, 10 site discoveries per 10 minutes, and 2,000 page checks inside a site run per 10 minutes. A site run stops at 2,000 pages. See `docs/adr/0005`, `docs/adr/0010` and `docs/adr/0015`.

Before a release, re-check the crawler tokens in `lib/crawlers.ts` against each vendor's page and update the `checked` dates (`docs/adr/0014`).
