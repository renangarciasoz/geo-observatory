# site

The public web app: a URL-first GEO page checker and one page per finding. Next.js App Router, TypeScript, Tailwind, deployed on Vercel.

## What is in here

```text
app/
  page.tsx              home: headline, composer, chips, findings cards, how it works, FAQ
  check/                results page (client side, calls /api/check)
  api/check/route.ts    the checker: fetch, measure, compare, return JSON
  platforms/ seo/ length/ formats/ page-types/   one static page per finding
  methodology/ about/
components/             header, footer, composer, cards, chart frame, charts, results view
lib/
  features.ts           page metrics, ported from the dataset pipeline
  extract.ts            main-content extraction with Mozilla Readability, presence signals
  safeFetch.ts          outbound fetch with SSRF guards, timeouts, size cap
  ip.ts                 blocked address ranges
  ratelimit.ts          per-address sliding window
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

Screenshots of the home page and two results pages, light and dark, at 375 px and 1280 px (needs a running `npm run dev` in another terminal and Playwright's Chromium once):

```bash
npx playwright install chromium \
  && npm run screenshots
```

They land in `site/screenshots/`, which is gitignored. The script prints a warning next to any page that scrolls horizontally.

Rebuild the benchmarks after the R analysis changes (reads `data/processed/geo_features.csv`, writes `data/public/benchmarks.json`):

```bash
npm run build:benchmarks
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

The checker never stores submitted pages or their content. It fetches, measures in memory, and returns metrics. Rate limit: 10 checks per minute per client address, per serverless instance. See `docs/adr/0005` and `docs/adr/0010`.
