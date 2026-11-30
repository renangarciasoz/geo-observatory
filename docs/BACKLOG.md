# Backlog

Grouped by area. Each item: why (the finding behind it), acceptance criteria, label, size (S under a day, M a few days, L a week or more). No GitHub issues yet; the gh CLI isn't set up in the working environment.

## Done

- Site v0.2 (2026-11-28): warm palette with light and dark themes, Fraunces display type, orbit logo, inline SVG illustrations, range bars on the results page.
- Action points only from measured effects (ADR 0012): `site/lib/effects.ts`, `site/lib/actions.ts`, unit tests.
- "Might help, not proven" block with cheap presence checks (`site/lib/unproven.ts`).
- Re-check with client-only history, before and after view, sparklines (ADR 0013).
- "Check a draft": pasted text or HTML measured in memory (`site/lib/draft.ts`).
- Lint (`eslint-config-next`) and a Playwright screenshot script.
- Phase 2 (2026-11-28): seven technical blocker rules with evidence (ADR 0014), the checklist line instead of a score (ADR 0012), blockers in the re-check history, site mode (ADR 0015; first version capped at 25 pages, replaced the same day by browser-driven checking with no cap), the printable report at `/check/report`, llms.txt in the unproven block.
- Layout and cards (2026-11-28): Container widths and 12-column grid, post layout with table of contents and key-numbers rail, two-column results page, one card system, `/design` page (ADR 0019).
- Posts (2026-11-28): twelve MDX posts in `site/content/posts` with every number imported from `data/public` through `<Val>`, `<CI>` and `<Chart>`, an "Outside this dataset" box with dated sources, a `/posts` index with tag and platform filters, redirects from the old finding URLs (ADR 0020).
- Research aggregates (2026-11-28): `site/scripts/research/` with bootstrap CIs, eight new JSON files in `data/public` (question types, domain types, industries, structure, unreadable, top vs rest, model summary, overview), tests on a fixture (ADR 0021). The "export the full model coefficients" item below is covered by `model_summary.json`.
- Site mode v2 (2026-11-28): browser-driven crawl of the whole site with the run saved per host, overview, issues by pages affected, per-page rows (ADR 0015 revised). `next-mdx-remote` replaced by `@mdx-js/mdx` (ADR 0020).
- SEO and GEO phase 1 (2026-11-28): `docs/seo-geo.md` with every change tagged PROVEN, STANDARD or EXPERIMENT and its source; per-page metadata and canonicals, per-post Open Graph images, sitemap with real dates, robots.txt from the crawler list, JSON-LD (WebSite, Article, BreadcrumbList, Dataset, Person) with a validator, visible chart tables with takeaways, author and dates on posts, a real 404, Lighthouse CI budgets, the no-JS check script, a richer home page (ADR 0022). Open: training crawlers in robots.txt.
- SEO and GEO phase 2, content (2026-11-28): all twelve posts rewritten past 2,000 words with a defining first paragraph, a comparison, per-platform and type-by-type sections, terms and limits, every number from the tables; the home page digest and reading guides; methodology sections on site runs, honesty and reuse; a glossary page; reader-facing text free of file names and decision records (`docs/seo-geo.md`).
- Readiness score (2026-11-28): 0 to 100 per page and per site, weights equal to the measured effects up to the plateau band, a blocker gates it to 0, composition shown next to the number; site overview with the score distribution, the status bar, the site's medians against the top sources and the "your question" card; utility pages out of the site score; page identity ignores www and trailing slashes; `npm run self-check` (ADR 0023, amends ADR 0012).
- Accessibility phase 1, spec (2026-11-30): `docs/accessibility.md` with how each agent reads pages (sourced), the People list (16 static and 6 rendered rules, WCAG 2.2 A and AA), the Agents list (Read 4, Act 9, Declare 5) with evidence, fix, severity, tag and source per rule, where each runs, and what is not checked; ADR 0024 (two sections outside the GEO score, no 0 to 100) and ADR 0025 (static on the server, browser in the CLI, measured spike before a server browser).
- Accessibility phase 2, People checks (2026-11-30): `site/lib/a11y/` (criteria, ARIA roles, accessible names, 16 static rules, approximate tree, not-checked list), one fixture per rule under `tests/fixtures/a11y/`; the People tab on the results page grouped by criterion with evidence, the automation caveat with its two sourced figures, "What this doesn't check" collapsed, the tree preview labelled approximate; the same in the PDF; a pages-affected figure in the site overview; `npm run a11y -- <url> --render` for axe-core and the focus, obscured and reflow tests in Playwright. The score never reads it (test).
- Accessibility phase 3, Agents checks (2026-11-30): Read 4 (server content, robots.txt for the four agent fetchers, one plain GET against a bot wall, reachable), Act 9 (names, clickable containers, icon-only, hover menus, forms, state in the URL, pagination, dialogs, label in name) and Declare 5 (WebMCP, llms.txt, markdown twin, API and agent cards, JSON-LD actions) in `site/lib/a11y/agents.ts` with six fixed probes and a host cache; one fixture per rule; the Agents tab with the tree first and unnamed controls marked, the tally "Read n of 4 · Act n of 9 · Declare n of 5" labelled not proven, every Act result labelled with its basis; the PDF and site-run lines; `Google-Agent` in the crawler list; the command line tool's rendered mode (DOM after JavaScript, computed tree, WebMCP after load); the local MCP server with `check_accessibility` and `get_accessibility_tree` (`docs/mcp.md`). Authoritative test run on the owner's machine after commit 191edd9: 21 files passed, 235 tests passed, 1 skipped, 0 failed.
- Accessibility phase 4, content and dogfooding (2026-11-30): four explainer posts labelled "Explainer" with no dataset numbers, dated sources and generated tree previews (`<OwnTree>`, `content/trees.json`, `npm run trees`); the home section "Can people and agents use your site?" with three cards to a sample result; six glossary terms; the `check_url` WebMCP tool behind feature detection with a test for the missing API; `.github/workflows/accessibility.yml` and `npm run a11y:ci`, which fail on any STANDARD failure on five pages and list the rest in the job summary; `ALLOW_LOCAL_TARGETS=1` for loopback in CI; explainers out of the self-check score and the no-JS table rule. Authoritative test run on the owner's machine after commit 7dce0ec: 247 passed, 1 skipped, 0 failed.
- Search Console cleanup (2026-11-30, ADR 0026): post filters moved from `/posts?tag=` to the URL fragment so no filter is a crawlable URL; `rel="nofollow"` on every link to a result; robots.txt down to `/api/` so the `noindex` on results pages can be read; `site/lib/legacyUrls.ts` with every URL ever published, a unit test against the routes and redirects, and `npm run check:urls` in CI; the API never answers 5xx (422 for an unreachable target or a fault of ours), Open Graph images fall back instead of failing; a self-referencing canonical on every page with a test; `docs/search-console.md` with the statuses in Google's words, the expected rows, the monthly routine and the export. First report, 2026-11-30: 3 alternate with canonical, 1 redirect, 13 crawled not indexed, nothing blocked, no 404 or 5xx; the 13 await the example export. Authoritative test run on the owner's machine after commit 44bfcf1: 27 files passed, 272 tests passed, 1 skipped, 0 failed.
- One readiness score, Part 1 of the product direction (2026-11-30, ADR 0027, `docs/product.md`): four categories 0 to 100 (AI answers, Crawl & index, People, Agents) and an overall with published weights (40, 25, 20, 15); every audit with an evidence badge (Measured, Standard, Not proven), its weight, its points and a reason in one table rendered from `site/lib/weights.ts` on the methodology page; length as a continuous audit with control points from the length curve; a blocker gates Crawl & index and AI answers to 0; 100 overall only when every scored audit passes, Declare included; Lighthouse-style gauges on the results page and the site overview, failing audits first with the detail on demand, a "what to fix first" list; the site score over every page with the four category scores per page; the PDF with the failing audits; `npm run self-check` prints the overall and categories. Our own pages do not score 100 yet (Part 3). Authoritative test run on the owner's machine before the commit: 29 files, 288 passed, 1 skipped, 0 failed.
- Our own site against its own score, Part 3 of the product direction (2026-11-30, `docs/own-site.md`): `/llms.txt` and `/llms-full.txt`; a markdown twin of every indexable page at its path plus `.md` with the link relation (`site/lib/markdown.ts`, `app/md/[...path]/route.ts`, the rewrites); `/openapi.json` (`site/lib/openapi.ts`); a `CheckAction` in every page's structured data, a schema.org fact only; the declarative WebMCP attributes on the check form; the four explainers merged into two of about 2,700 words with real comparison tables, the retired addresses redirected and in the legacy list, a test holding explainers to the plateau band and a comparison without dataset numbers. No MCP server card until the server exists (Part 4). The self-check table on a deployed copy is the owner's to paste.
- Rendered checks hosted by the site, Part 2 of the product direction, spike and proposal (2026-11-30, ADR 0028 proposed): `spike/rendered/` with the function variant (slim Chromium through playwright-core), the service variant (Playwright's image, a Dockerfile), the request policy on every subresource, a 20 s cap, 3 checks per address per minute, 2 browsers per process, nothing stored, an SSRF fixture and a measurer that prints the ADR's table; the renderer gained a swappable launcher and a cap that rejects instead of exiting. The UI says "Coming soon" for the rendered rules and shows no command. No timing could be measured in the sandbox (no Chromium, no installs, no containers); the owner measures on a laptop. Pricing for Vercel, Cloud Run, Fly.io and Browserless with sources and the monthly cost at 1k, 10k and 100k checks is in the ADR; no account, project, service or paid resource was touched.
- Production origin guard (2026-11-30): for a few days the production value of `NEXT_PUBLIC_SITE_URL` was a typo for a domain nobody owns, so every canonical, the sitemap, the robots.txt Sitemap line and og:image named it (`docs/search-console.md`, "Incident"). Now `site/lib/productionHosts.json` is the allowlist, a production build fails when the variable names any other host and the message says which variable to fix (`assertProductionOrigin`, `tests/origin.test.ts`), `npm run check:origin` fetches the home page, a post, the sitemap and robots.txt and fails on any other host, and `.github/workflows/post-deploy.yml` runs it with the URL check against production after every production deploy.
- Benchmark harness on fixtures (2026-11-30, accessibility phase 5 step 3): `benchmark/` with the harness, task generator, grader, arms A, B, C, F and a scripted arm S, the Playwright driver and a static driver, the three caps and the spend ledger, the kill switch, robots.txt for the harness token and the agent fetchers, the submit hard stops in the driver, the page and the network layer, key redaction; 32 tests with `node --test`; the fixture run (scripted arm, static driver, two fixture shops) in `docs/benchmark/design.md` section 12. No model has run; no token counts measured yet; nothing live. Authoritative runs on the owner's machine before the commit: site vitest 28 files, 275 passed, 1 skipped, 0 failed; benchmark `node --test` 32 of 32.
- Accessibility phase 5, design only (2026-11-30): `docs/benchmark/design.md`, pre-registered hypotheses with the result that would mean "accessibility doesn't matter for agents", the sample frame with a reproducible selection procedure and ten pilot sites for approval (robots.txt of sixteen candidates checked; the large news sites disallow the agent fetchers), three task families with machine-checkable success and a hard stop before any submit, the arms (Claude Sonnet 5.5 and GPT-6.2 Sol primary, Opus 5.5 and a screenshot arm optional, one product by hand), costs per run, site, pilot and study from the vendors' pricing pages, the failure taxonomy, sample size (about 200 sites to detect a 20-point difference), the clustered logistic model with bootstrap intervals, ethics and a kill switch, the dataset schema. Nothing has run.

## Analysis

### Export the full model coefficients

Why: the checker can only cite effects that are in `data/public`. The linear and logistic models also estimate page length (log words), headings per 1,000 words, title match and Domain Rating, but only the format terms were exported. Headings and title match are therefore comparison-only on the results page.

Acceptance: `data/public/model_effects.json` with every term of `lm_geo` and `glm_geo` (estimate, CI, p, n); `site/lib/effects.ts` reads structure and title match from it; the action rules and tests cover them; the methodology page lists the model n from the file instead of a constant.

Label: analysis, site. Size: S.

### Models per platform

Why: the pooled model uses platform as a control, and the format effects on ChatGPT were much smaller than on Google and Perplexity in the raw comparison (section 5). A single coefficient hides that.

Acceptance: one linear and one logistic model per platform, same predictors as the pooled models; a table of coefficients side by side; `format_effects.json` gains a `platform` column or a sibling file; the formats page shows the split.

Label: analysis. Size: S.

### Length x format interaction

Why: formats looked huge in the raw comparison and small in the model, because pages with a definition are about eight times longer. The question "does a definition help more on a short page?" is still open.

Acceptance: interaction terms between `log_words` and each format flag; a plot of predicted influence by length with and without each format; written conclusion in the report.

Label: analysis. Size: S.

### Results by question type

Why: `question_type` (what_is, why, how_to, comparison, list, which, opinion, other) was only used as a control. A how-to page should matter more for how-to questions; the data can check that.

Acceptance: format effects by question type; a heatmap like the industry one; note on the "other" bucket (a third of questions).

Label: analysis. Size: M.

### Semantic features as a second layer

Why: `emb_answer_cit_cosine` and `emb_question_cit_cosine` were left out of the baseline because they measure answer similarity (ADR 0002). `emb_question_cit_cosine` only needs the question and the page, so it is a fair predictor of relevance.

Acceptance: a second model that adds `emb_question_cit_cosine` and the LLM labels (`llm_relevance_score`, `llm_content_quality`); comparison of R-squared with the baseline; a clear note that the baseline stays the headline.

Label: analysis. Size: M.

### Better model for the bounded 0 to 1 response

Why: `influence_pct` is bounded, and the linear model's diagnostics show it (predictions above 1, shrinking spread near the ceiling). Keep linear as the baseline for readability.

Acceptance: a beta regression or a GLM with a logit link on `influence_pct`; coefficient signs and sizes compared with the linear model; report says whether any conclusion changes.

Label: analysis. Size: M.

### Export cluster centroids from R

Why: the checker assigns a page type by nearest centroid on two of the five clustering variables, standardised with the benchmark scale (an approximation). Exporting the real centroids and scaling lets the checker assign the type exactly.

Acceptance: `data/public/page_type_centroids.json` with the five scaled centroids per cluster and the mean and sd used for scaling; `site/lib/compare.ts` uses them when present, with Domain Rating treated as missing (mean) since the checker can't measure it; tests updated.

Label: analysis, site. Size: S.

### More effects once the dataset refreshes

Why: the action rules are only as rich as the exported effects. When the collector produces a new snapshot, the same models can be refit and the checker picks up any new or changed coefficient without code changes, as long as the JSON shapes stay the same.

Acceptance: a documented refit procedure in `analysis/` (the R file stays the student's); a version field in the exported effect files; the methodology page shows the dataset date the effects come from.

Label: analysis, data. Size: S.

## Collector

### Weekly collector

Why: the dataset is one snapshot from one lab. The project's point is to track how citation behaviour changes.

Acceptance: a Python collector in `collector/` that sends a fixed question set to the ChatGPT, Perplexity and Gemini APIs weekly, stores the answer, the cited URLs and the model name and version for every call, runs on a schedule (GitHub Actions), and writes aggregates to `data/public/snapshots/`; raw answers stay out of git; provider terms reviewed before anything is published.

Label: collector. Size: L.

### Headless browser fetch and a fetch-failure metric

Why: a quarter of cited pages blocked the dataset's crawler. A collector that can't read those pages measures the wrong population.

Acceptance: Playwright fallback for pages that fail or return a bot challenge, with the same feature extraction; a published metric "share of cited pages we could read" per platform per week.

Label: collector. Size: M.

### Store non-cited candidates

Why: the dataset only has cited pages, so it can't say why a page gets cited (ADR 0005 limitations, methodology). The top 10 organic results for each question are a natural control group.

Acceptance: for each question, store the top 10 search results (domain and URL, from a search API with acceptable terms) next to the cited pages; a first analysis of cited vs not cited on the same page features.

Label: collector. Size: L.

### YouTube and Reddit presence metric

Why: YouTube was the most cited domain and had to be dropped from the text analysis; Reddit and other user-content platforms were cited a lot too. Their share is a finding on its own.

Acceptance: a weekly share of citations to video and user-content platforms per platform and per industry, published as an aggregate.

Label: collector. Size: S.

### API vs consumer UI comparison

Why: the dataset came from the consumer products. Collecting through APIs may cite differently (different models, no personalisation, different search layer).

Acceptance: a one-off run of the same questions through the consumer UIs (manual or browser automation) for one week; a comparison of sources per answer and domain mix; a documented decision on which path the weekly collector uses.

Label: collector. Size: M.

## Site

### Measure the unproven items properly or drop them

Why: the "Might help, not proven" block lists structured data, dates, author info, page speed and JavaScript rendering. The honest next step is to measure them in the collector's data so they either become effects or get removed.

Acceptance: the collector records the same presence flags per cited page; one analysis pass per item; each item either moves to `format_effects.json`-style evidence or stays in the block with a "measured, no effect" note.

Label: site, collector, analysis. Size: M.

### Time series view

Why: once the collector runs, the interesting question is change over time.

Acceptance: a page per metric (sources per answer, domain type mix, video share, format rates) with a line per platform over weeks; reads from `data/public/snapshots/`; static build.

Label: site. Size: M.

### "What changed this week"

Why: most visitors won't read charts. A short generated summary is the hook.

Acceptance: a page that lists the biggest week-over-week changes with the numbers behind each, generated at build time from the snapshots, no LLM needed for the first version.

Label: site. Size: M.

### Shareable results link without storing page content

Why: people want to send results to a colleague. ADR 0005 forbids storing the page, and ADR 0013 keeps history in the browser.

Acceptance: a share link that encodes the computed metrics (not the page) in the URL or in a short-lived signed token, with a note that it is a snapshot from a given date; the results page can render from that payload without re-fetching.

Label: site. Size: S.

### Draft diff against the live page

Why: "Check a draft" measures pasted text on its own. Comparing a draft with the live URL in one view would show the before and after without publishing.

Acceptance: a draft check can be filed under a URL the user names; the before and after view then compares the draft with the last live check; nothing leaves the browser except the draft text for measurement.

Label: site. Size: S.

### Optional AI-written suggestions

Why: the action points are rule-based and tied to findings, which is honest but generic. A model could tailor the wording to the page's topic.

Acceptance: an opt-in button that sends the metrics and the user's question (never the page text) to a model and shows suggestions clearly marked as generated; off by default; cost cap; never adds an action the rules didn't produce.

Label: site. Size: M.

### Crawler list check before each release

Why: the robots.txt rule depends on `site/lib/crawlers.ts` being current (ADR 0014). A stale list gives false "allowed" verdicts.

Acceptance: a release checklist item that opens every source URL in the list and updates the `checked` dates; a test that fails when any entry is older than 120 days.

Label: site. Size: S.

### SEO and GEO phases 2 to 4

Why: phase 1 (the technical foundation) is done; `docs/seo-geo.md` lists what the next phases are: content fixes with the checker run on every post, the experiments (llms.txt, markdown copies, IndexNow, stable JSON URLs with CORS), and measurement (CI, analytics with AI referrers, the citation tracking routine, the launch checklist). Each experiment has a review date in that file.

Acceptance: as written per phase in `docs/seo-geo.md`; the checker reports zero blockers on every post; Lighthouse CI budgets pass in CI.

Label: site. Size: L.

### Training crawlers in robots.txt

Why: `GPTBot`, `ClaudeBot` and `Google-Extended` are not named in robots.txt, so the `*` rule allows them. The vendors say a disallow does not change citations. The owner has not decided (`docs/seo-geo.md`, open question).

Acceptance: a decision recorded in `docs/seo-geo.md`; `site/app/robots.ts` updated if blocking; a test for the file's rules.

Label: site. Size: S.

### Accessibility phase 5: the agent task benchmark

Why: phases 1 to 4 are done (`docs/accessibility.md`, ADR 0024, ADR 0025, `docs/mcp.md`), the design is written (`docs/benchmark/design.md`), the ten pilot sites and the caps are approved, and the harness is built and tested on fixtures (`benchmark/`). Every Act and Declare result still says "not proven" because nobody has measured whether passing them changes what an agent achieves. What follows, in order and each gated on the owner: a first model run on the fixtures for the measured token counts; the two practice sites; the other eight; then the full study's budget from the pilot's measured cost per run. Nothing that costs money or touches a site runs before the owner writes "go live".

Acceptance: the harness with the kill switch and the hard stops under test; a pilot report with measured cost per run; if the pilot works, the full-study budget and a dataset plan here.

Label: research. Size: L.

### Dogfooding follow-ups

Why: the first CI run of `accessibility.yml` is the first time the site's own pages meet the browser rules; whatever it finds gets fixed and listed in `docs/accessibility.md` ("Dogfooding"). `content/trees.json` is generated on the owner's machine before the explainers show real trees.

Acceptance: the job green on main; the dogfooding table updated; trees committed.

Label: site. Size: S.

### Server-side browser for rendered checks: the measured spike (built, waiting for the owner's numbers and decision, ADR 0028)

Why: the owner decided on 2026-11-30 that the web checker stays static and rendered checks run in the command line tool (ADR 0025). If a server-side browser is ever wanted, a spike with `@sparticuz/chromium` must first record bundle size, memory, cold start, p95 duration, cost per 1,000 checks and an SSRF test over subresource requests against the go/no-go lines in the ADR. Not scheduled.

Acceptance: the numbers recorded in ADR 0025 and a decision; if go, `/api/check?render=1` as its own route with its own rate limit.

Label: site. Size: M.

### Site mode: printable report and re-check deltas

Why: the site run is saved in the browser and can be resumed (ADR 0015), but there is no printable or shareable version of it, and "Check again" replaces the old run instead of comparing with it.

Acceptance: a `/site/report` page like `/check/report`, print CSS, from the saved run; "Check again" keeps the previous run's counts and shows which pages gained or lost a blocker. Nothing server side.

Label: site. Size: M.

### Shared rate limit store

Why: the in-memory limit is per serverless instance (ADR 0010).

Acceptance: Upstash or Vercel KV backed sliding window; same limits; tests.

Label: site. Size: S.

## Data

### Monthly open snapshot with data dictionary

Why: the project's phase 4 is open data. Aggregates only (ADR 0005).

Acceptance: a monthly `snapshot-YYYY-MM.json` under `data/public/snapshots/` with metrics per platform and industry, a `DATA_DICTIONARY.md` describing every field, a license line, and a download link on the site.

Label: data. Size: M.

### Check provider terms before publishing API-derived data

Why: the collector will use OpenAI, Perplexity and Google APIs. Their terms limit what can be published from outputs.

Acceptance: a written review in `docs/` of each provider's terms for publishing aggregated citation data; a decision per provider on what is published; the collector README links to it.

Label: data. Size: S.
