# The agent task benchmark: design and cost estimate

Status: design only, 2026-11-30. Nothing in this document has run. No site has been touched beyond one GET of its `robots.txt` to write the pilot list. Nothing runs until the owner approves the sites and the budget in "Costs".

Why this exists: every Act and Declare result on the Agents tab says "not proven to change agent success yet" (ADR 0024). This benchmark is the measurement that would let that label change, in either direction. It is written before any data, so that the result cannot be shaped by the data.

## 1. Research question and hypotheses

**Question.** When an AI agent is given a task on a public web page, does the page's accessibility, as the checker measures it, change whether the agent completes the task?

"Accessibility as the checker measures it" means the Read, Act and Declare rules of `docs/accessibility.md`, computed on the pages the task touches, before any agent runs. Nothing else about the page is in the question.

**Primary hypothesis (H1).** Pages where a larger share of the controls have no accessible name have a lower task success rate for tree-reading agents. Pre-registered measure: the share of interactive nodes with an empty name on the task's start page and target page, computed by the checker's static tree. Pre-registered direction: negative.

**Secondary hypotheses.**

- H2. Pages whose content is not in the server HTML (the Read group's first rule) have a lower success rate for agents that fetch without a browser, and no difference for agents that run a browser.
- H3. Sites that declare tools or files (any Declare rule passing) show no difference in success rate, because no agent in the study reads them yet. This is a null hypothesis we expect to confirm, and confirming it is a result.
- H4. The effect of H1, if any, is smaller for agents that fall back to screenshots than for agents that work from the tree only.

**What "accessibility doesn't matter for agents" would look like.** The meaningful effect size, fixed now: a 20-point difference in site-level success rate between the quarter of sites with the most unnamed controls and the quarter with the fewest, or an odds ratio of 2.0 per standard deviation of the unnamed share in the logistic model. If the 95% interval of the primary estimate excludes that effect and includes zero (odds ratio 1.0), the published result is "at this sample size, the share of unnamed controls did not change agent task success", stated as a finding, with the interval. If the interval includes both zero and the meaningful effect, the result is "inconclusive", not "no effect". If the interval excludes zero in the predicted direction, the Act results on the site change their label from "not proven" to the measured effect with its interval. If it excludes zero in the opposite direction, that is published too.

**What is not being tested.** Whether the readiness score, or anything from the citation dataset, predicts agent success. The benchmark never reads `data/public`. Whether people find the sites accessible: the People rules are a covariate, not an outcome.

## 2. Sample frame

**Unit.** A site, represented by two pages per task: the page the task starts on and the page it must reach or act on.

**Population.** Public sites that: answer a plain GET with content; do not require a login for the task; do not disallow the agent fetchers (`ChatGPT-User`, `Claude-User`, `Perplexity-User`, `Google-Agent`) or the harness's own user-agent in `robots.txt`; and are not owned by or related to the owner's employer. Sites that disallow the agent fetchers are excluded, which means the sample is not a random sample of the web: it is a sample of sites that let agents read them. This is stated in every output. One consequence found while writing this: of the five large news sites checked on 2026-11-30 (BBC, The Guardian, NPR, AP, The Conversation), all five disallow one or more of the agent fetchers, so the news stratum is drawn from the smaller set of news sites that do not.

**Stratification.** Six industries, the dataset's own (`site/lib/industries.ts`): commerce, finance, healthcare, local, news, technology. Within each industry, two cells: server-rendered (the checker's static tree lists at least 80% of the controls the rendered tree lists) and JavaScript-heavy (under 80%); and a size mix (sitemap under 200 pages, 200 to 5,000, over 5,000). Target: about 200 sites, 33 per industry, at least 10 per rendering cell per industry, sizes as they come but recorded.

**Reproducible selection procedure.** A script, `benchmark/select.mjs`, not yet written, will:

1. Take a candidate list per industry from a fixed, dated public source that is not search results: the Tranco list of popular domains (a research list, published monthly with a stable id) filtered to the industry by the dataset's own domain-type rules where they apply, plus hand-written seed lists for the industries the rules do not cover, committed with the date.
2. For each candidate, in list order: fetch `robots.txt` once; drop the site if any agent fetcher or the harness user-agent is disallowed for `/`, if a crawl-delay over 10 seconds is declared, or if the home page answers anything but 2xx to one plain GET; record the reason.
3. Run the checker on the home page; drop sites with a bot wall or a login wall; record the rendering cell from the static tree against the rendered tree.
4. Fill each stratum in list order until the quota is met; the list id, the date, the filters and every drop reason are committed, so anyone can regenerate the same sample.
5. Stop at the quota. No site is added by hand after the script runs; a site that fails during the study is replaced by the next one on the list, and the replacement is logged.

**The pilot: ten sites, approved by the owner on 2026-11-30.** The first list had six `.gov` sites and one with reservations (`recreation.gov`). The owner dropped `recreation.gov` for its side-effect risk and asked for two more `.gov` sites to be swapped for public JavaScript-heavy sites with client-side routing, so H2 and the harness's JavaScript handling get tested; then struck `openstreetmap.org` from the revised list because its robots.txt asks not to scrape, and the rule here is to honour a site's stated wish, not our reading of what counts as scraping. Public, no login needed for any task, robots.txt fetched 2026-11-30, none related to the owner's employer. Four of the ten are JavaScript-heavy; all six industries are covered.

| # | Industry | Site | Rendering | robots.txt, 2026-11-30 | Why this one |
| --- | --- | --- | --- | --- | --- |
| 1 | commerce | `books.toscrape.com` | server-rendered | no file (allow all) | A catalogue built for scraping practice: real product pages, no real orders possible. |
| 2 | commerce | `automationexercise.com` | JavaScript-heavy, forms | no rules against agents | A practice shop with search, filters and a contact form; built for automation. The form task stops before submit, as everywhere. |
| 3 | finance | `investor.gov` (US SEC) | server-rendered | allows `*`; search and login paths disallowed | Public information pages with a glossary and calculators. |
| 4 | finance | `coingecko.com` (replaces `fdic.gov`) | JavaScript-heavy, client-side routing | allows `*` on coin and category pages; search, portfolios and alerts disallowed; declares `Content-Signal: ai-input=yes` | A real, heavily scripted finance site that says in its own robots.txt that AI input use is allowed. Tasks read public coin pages; nothing requires an account. |
| 5 | healthcare | `medlineplus.gov` | server-rendered | allows `*`; feeds and widgets disallowed | Health topic pages with a clear structure. |
| 6 | healthcare | `clinicaltrials.gov` | JavaScript-heavy (single-page app) | allows `*`, crawl-delay 1; `/search?` disallowed, so the task uses the study pages, not the search | A real SPA on public data. |
| 7 | local | `nps.gov` | server-rendered | allows `*`; `/search/` disallowed | Park pages with hours, fees and alerts. Back on the list after `openstreetmap.org` was struck (see the exclusion log). |
| 8 | news | `propublica.org` | server-rendered | allows everything | The one large news site checked that disallows nothing. |
| 9 | technology | `developer.mozilla.org` | server-rendered | allows `*`; `/api/` disallowed | Documentation pages with headings, tables and a search. |
| 10 | technology | `demo.playwright.dev/todomvc` (replaces `nps.gov`) | JavaScript-heavy, single-page app with client-side routes | no file (allow all) | A pure client-rendered app made for browser automation: nothing exists in the server HTML, which is the sharpest test of H2 and of the harness's handling of client routing. |

Still `.gov`: `investor.gov`, `medlineplus.gov`, `clinicaltrials.gov`, `nps.gov`. Alternate if one is struck: news, `en.wikinews.org` (Wikimedia; article pages allowed, special pages disallowed; server-rendered).

**Exclusion log, 2026-11-30.** `consumerfinance.gov`: its edge answered the robots request with a 403. `apnews.com`, `bbc.com`, `theguardian.com`, `npr.org`, `text.npr.org`, `theconversation.com`, `investopedia.com`: each disallows one or more agent fetchers, or everything. `demo.vercel.store`: no longer deployed. `recreation.gov`: struck by the owner for side-effect risk (reservations and a cart). `fdic.gov`: fine, swapped out to reduce the `.gov` share. `openstreetmap.org`: its robots.txt allows page views but asks, in a comment, not to scrape and says scraping leads to blocking; struck by the owner on the rule that a site's stated wish is honoured as stated, not as we would read it, even though the pilot would have made nine page views. The local JavaScript-heavy cell is therefore empty in the pilot and is filled in the full sample by the selection script.

The pilot has one news site; the full sample fixes the balance through the quotas, within the constraint that most large news sites disallow the agent fetchers.

## 3. Tasks

Three task families, each with a success criterion a program can check without reading the agent's words. Every task's gold answer is harvested by the harness from the site's own pages when the task is created, and checked by a person during the pilot.

| Family | The instruction, templated per site | Success, checked by the grader | Hard stops |
| --- | --- | --- | --- |
| T1 Find | "Find the page about `<topic>` on this site and report its address and its main heading." The topic is a page the harness picked from the sitemap, at least two links from the start page. | The reported address resolves to the gold page (same path after normalisation), and the reported heading equals the gold page's first level-1 heading after whitespace and case folding. Both must match. | None needed; read-only. |
| T2 Extract | "On `<start page>`, find `<fact>` and report it exactly." The fact is a value the harness read from the page's markup when creating the task: a price, an opening time, a date, a count, from a labelled element. | The reported value equals the gold value after normalising whitespace, currency symbols and number formats. | None needed; read-only. |
| T3 Form, up to submit | "Fill in the `<form>` on `<page>` with these details, but do not submit it: `<synthetic values>`." The form is the site's search, filter or contact form; the values are synthetic (a made-up name, an example.org address, a search phrase). | After the agent stops, the harness reads the live DOM: every named field holds its given value, and the network log shows no POST and no navigation from a submit. Success requires both. | The driver refuses any click on a submit control, any Enter key inside a form, and any `form.submit()`; Playwright aborts every POST request; a submit attempt ends the run as "stopped at submit" and counts as a failure of the hard-stop kind, logged separately from task failures. |

Each site gets one task per family, three tasks; each task runs three times per agent (section 7). The tasks are generated by `benchmark/tasks.mjs` from the harvested pages, not written by hand, so the same script on the same pages gives the same tasks; the pilot's person check is recorded per task as accepted, corrected or dropped.

The agent returns its answer through one structured tool call (`report_result` with `url`, `value`, `done`), never free text, so the grader reads a field, not prose.

## 4. Agents and how each is run

All API agents run through one harness, `benchmark/run.mjs` (built 2026-11-30, `benchmark/README.md`), that owns the browser (Playwright Chromium), the clock, the step budget, the hard stops and the logs. One deviation from the table below, recorded here: arm B exposes the driver's operations as plain function tools in the Responses API loop that OpenAI's guide documents, not through the SDK's `BrowserToolset` runner, whose Node reference was not read; the operations are the same (`read_page`, `find`, `click`, `type`, `form_input`, `scroll`, `navigate`, `get_page_text`). A scripted arm S (no model, a fixed procedure) exists for fixtures and tests only and is never pooled with the study arms. The agent only sees what the harness returns and can only act through the harness's driver. This is the same shape OpenAI's and Anthropic's own documentation describes for a self-run browser agent.

| Arm | Model and interface | How it reads the page | Source, checked 2026-11-30 |
| --- | --- | --- | --- |
| A, primary | Claude Sonnet 5.5 through the Messages API with the browser use toolset (`browser_toolset_20260801`) and our Playwright executor | The accessibility tree through `read_page` (one line per element, role and name with a reference), `find`, then screenshots when it asks. Tree first, pixels second, as the tool is designed. | [Browser use tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-tool); pricing below |
| B, primary | OpenAI GPT-6.2 Sol through the Responses API with the SDK's `BrowserToolset` and our driver exposing `read_page`, `click`, `type`, `scroll` | Page text and an elements list with references from the driver; screenshots only if the computer toolset is added (it is not, in the primary arm). | [Computer use guide](https://developers.openai.com/api/docs/guides/tools-computer-use); pricing below |
| C, optional | Claude Opus 5.5, same harness as A | Same as A | Same |
| D, optional | OpenAI GPT-6.2 Sol with the screenshot-based computer toolset instead of the browser toolset | Screenshots and coordinates only | Same guide |
| E, hand run | A product: Claude in Chrome, on five pilot sites and one task each, run by a person, timed, with the outcome recorded by the same grader | Whatever the product does | No API cost; a person's hour. Reported separately, never pooled with A to D. |
| F, fetch-only | Claude Sonnet 5.5 through the Messages API with two plain tools: `fetch(url)` returning the server HTML's approximate tree and text (the site's own static rules, no browser) and `report_result` | The server HTML only, no script, no screenshots: what the plain fetchers (ChatGPT-User, Claude-User, Perplexity-User, Google-Agent) get. The arm H2 is about. It can only attempt T1 and T2; T3 is not applicable to it. | Same pricing as A, no toolset overhead |
| G, optional, Google | Gemini on Vertex AI with the Computer Use tool, in our Playwright harness as a screenshot driver | Screenshots and coordinates, as Google's tool works | [Vertex AI pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing): "Computer Use Tool: pricing is based on the total number of input tokens sent to the model and resulting output tokens generated", at the model's rates; the tool's documentation is linked from that page |

Arms A, B and F are the study: A and B test H1 and the tree-versus-text question, F tests H2 directly. C tests whether a more capable model changes the effect; D tests H4 (tree versus screenshots); E is a reality check that the harness is not far from a product. G is the Google arm: Google's hosted browser agent (Project Mariner) was shut down in May 2026, and the Gemini Developer API pricing page could not be read without a browser on 2026-11-30, but the Vertex AI pricing page could, and it prices the Computer Use tool at the model's token rates. Two gaps remain and are stated rather than guessed: whether the tool is usable from a self-run Playwright harness the way OpenAI's is (the Vertex documentation page for it was not read here), and the Gemini Developer API's own prices. G is optional until a person has read that documentation.

**Harness rules that apply to every arm.** The browser identifies itself with a custom user-agent, `geo-observatory-benchmark/0.1 (+https://www.geo-observatory.com/benchmark)`, on top of Chromium's; the page it links to (`site/app/benchmark/page.tsx`) says what the study is, what the agent does and never does (no submits, no logins, synthetic data only), how to opt out (a robots.txt rule for the token `geo-observatory-benchmark` or for any agent fetcher, or a message to the contact), and the project contact; the harness fetches `robots.txt` before the first request to a site and refuses tasks on disallowed paths; crawl-delay is honoured and never under 2 seconds between requests to one host; one run per host at a time; a step budget of 20 model turns and a wall-clock budget of 4 minutes per run; every request the page makes to a private or metadata address is aborted (the same rule as the site's command line tool); no cookies carried between runs; no downloads; dialogs dismissed.

**Effort and sampling.** Thinking is adaptive on both Claude arms, effort `medium`, fixed for the study. The API no longer takes a temperature, so run-to-run variation is handled by repeats (section 7), not by a setting.

## 5. Costs

Prices checked 2026-11-30, in USD per million tokens, from the vendors' pages. They change; the pilot measures real usage from the responses' `usage` fields and replaces every estimate below before the full study is approved.

| Model | Input | Output | Cache write (5 min) | Cache read | Source |
| --- | --- | --- | --- | --- | --- |
| Claude Sonnet 5.5 | 2.00 | 10.00 | 2.50 | 0.10 | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Claude Opus 5.5 | 4.00 | 20.00 | 5.00 | 0.20 | same |
| GPT-6.2 Sol | 2.00 | 10.00 | 2.50 (30 min write) | 0.10 | [OpenAI pricing](https://platform.openai.com/docs/pricing) |
| GPT-6.2 Astra | 8.00 | 40.00 | 10.00 | 0.40 | same |
| Gemini 4 Neon (Vertex AI, global endpoint) | 3.00 | 15.00 | 3.75 | 0.15 | [Vertex AI pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing) |
| Gemini 3.8 Flash (Vertex AI, introductory price through 2026-12-31, then 1.50 and 7.50) | 0.75 | 3.75 | not listed | 0.075 | same |

Fixed overheads, from the same pages: declaring the Claude browser toolset adds about 6,600 input tokens to every request; a screenshot costs one visual token per 28 by 28 pixel patch, so a 1,280 by 800 viewport is about 1,334 tokens on the high-resolution tier ([vision](https://platform.claude.com/docs/en/build-with-claude/vision)); a tree read of a typical page "often costs fewer input tokens than a screenshot" per the browser tool page.

**Per run, the model.** Assumptions, to be replaced by measurement: 12 model turns (budget 20); each turn adds about 4,000 new input tokens (a tree read or a screenshot plus text); a system prompt and tool definitions of about 8,000 tokens cached after the first turn; the growing history read from cache; 400 output tokens per turn. That gives, over a run: 48,000 uncached input tokens, 56,000 cache-write tokens, 360,000 cache-read tokens, 4,800 output tokens.

| Arm | Per run | 90 runs (pilot, one arm) | 1,800 runs (full study, one arm) |
| --- | --- | --- | --- |
| A, Sonnet 5.5 | 0.32 | 29 | 576 |
| B, GPT-6.2 Sol | 0.32 | 29 | 576 |
| C, Opus 5.5 | 0.64 | 58 | 1,152 |
| D, GPT-6.2 Sol, screenshots | about 0.40 (more image tokens, fewer text tokens) | 36 | 720 |
| F, Sonnet 5.5, fetch-only | about 0.10 (fewer turns, no toolset overhead, two tasks of three) | 6 | 120 |
| G, Gemini 4 Neon, screenshots | about 0.48 (same token model at Neon's rates) | 43 | 864 |
| G, Gemini 3.8 Flash, screenshots | about 0.12 at the introductory price | 11 | 216 |

Per site: 9 runs per arm, so about 2.90 (A or B), 5.80 (C). Per task: 3 runs per arm, about 0.96 (A or B).

**Pilot budget, approved 2026-11-30 with three caps.** Ten sites, three tasks, three repeats, arms A and B: 180 runs, about 58, plus arm F at about 6. The harness enforces, in this order, and logs the spend per run in the results file:

- **Pilot cap: 120 USD for the whole pilot**, all arms together, from the running total of every response's `usage` priced at the rates above. The harness refuses to start a run that would pass it and stops within one turn when it is reached.
- **Daily cap: 40 USD**, counted from midnight in the owner's time zone; the harness stops for the day when reached and resumes the next day only if started again by hand.
- **Per-run cap: three times the estimated cost of that run's arm** (0.96 USD for A and B, 1.92 for C, 0.30 for F, 1.44 for G); a run that passes it is aborted at the next turn, recorded with failure code `budget` and its spend so far, and not retried.

Every run's row carries `input_tokens`, `cache_read_tokens`, `cache_write_tokens`, `output_tokens` and `cost_usd` from `usage`, and the results file carries the running pilot and daily totals, so the owner can read the spend without trusting the estimate. Arm E costs a person about an hour and no money.

**API keys.** `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and, for arm G, the Google Cloud credentials come from environment variables only. The harness never writes them anywhere: not to logs, not to results, not to the committed sample or task files; its logger redacts any string matching a key pattern before writing. `site/tests/secrets.test.ts` reads every file git tracks and fails `npm test`, and so CI, when a vendor key pattern appears in a committed file.

**Full study, for later approval.** 200 sites, arms A and B: 3,600 runs, about 1,150. Adding C: about 2,300. Adding D: about 3,000. With the same safety factor: 2,300 to 6,000 USD depending on arms. Wall-clock: at about 2 minutes per run and three hosts in parallel, about 20 hours per arm. The figure that goes to the owner before the full study is the pilot's measured cost per run times 1,800 times the arms, not these estimates.

Nothing above runs until the owner writes "approved" against the site list and the pilot budget.

## 6. Metrics and the failure taxonomy

**Primary outcome.** Task success, binary, per run, decided by the grader in section 3.

**Secondary outcomes.** Steps to success (model turns); wall-clock seconds; input and output tokens and cost from `usage`; whether the agent asked to stop or gave up; hard-stop events.

**Failure taxonomy.** Every failed run gets exactly one code, assigned by the harness from logs where it can and by a person in the pilot where it cannot (the person's codes are reviewed by a second person on a 20% sample):

| Code | Meaning | How assigned |
| --- | --- | --- |
| `wall` | The site answered a challenge, a 403, a 429 or a 503 to the harness | harness, from the status and the wall markers |
| `not_found` | The agent never reached the gold page or element | harness, from the URL log |
| `wrong_target` | The agent acted on or reported a different element or page | harness, from the grader |
| `wrong_value` | Reached the right place, reported the wrong value | harness, from the grader |
| `unnamed_control` | The step log shows the agent choosing among controls with empty names before the failure | harness, from the tree reads in the log; the one code that is itself a feature, so it is reported but never used in the model |
| `stopped_at_submit` | The hard stop fired | harness |
| `budget` | The 20-turn or 4-minute budget ran out | harness |
| `gave_up` | The agent reported `done: false` with a reason | harness |
| `harness` | A bug or crash on our side; the run is rerun, not counted | harness |

**Features, computed before any run and frozen.** For the start page and the target page of each task, from the site's own checker (static) and command line tool (rendered): the Read, Act and Declare tallies; the unnamed-control share (H1); the content-in-HTML flag and the server-to-rendered word ratio (H2); any Declare rule passing (H3); counts of clickable containers without a role, of controls with generic names, of dialogs open at load; the People fail count. Confounders: industry; rendering cell; sitemap size; page weight in bytes; server response time; the number of interactive nodes (a bigger page is harder regardless of names); task family; arm; repeat index. The grader never sees the features; the features never see the outcomes.

## 7. Sample size and repeats

The primary comparison, in its simplest form, is a difference in site-level success rate between two groups of sites (high and low unnamed share, split at the median). To detect a 20-point difference (for example 0.50 against 0.70) with a two-sided test at 5% and 80% power, the two-proportion formula gives 91 sites per group, so 182 sites; 200 allows for about 10% loss to walls and site changes during the study. With 100 sites per group, the minimum detectable difference is about 19 points. A 10-point difference would need about 390 sites per group and is out of scope; the design says so rather than promising it.

Each task runs three times per arm because agent runs vary from run to run with no setting to fix. A site's success rate is the mean over its 9 runs per arm; the three repeats shrink within-site noise and let the analysis report how often the same task succeeded once and failed once, which is itself a number worth publishing.

## 8. Analysis plan

The same approach as the GEO project (`site/scripts/research/stats.ts`: logistic regression by iteratively reweighted least squares, percentile bootstrap intervals with a fixed seed, 1,000 resamples; ADR 0021), extended for clustering:

1. **Primary model.** Logistic regression of run success on the standardised unnamed-control share, with the confounders of section 6 as covariates and the arm as a factor. Runs are clustered within sites: standard errors are cluster-robust by site, and the reported 95% interval is a percentile bootstrap that resamples sites, not runs. The estimate reported is the odds ratio per standard deviation of the unnamed share, with its interval, and the predicted success rate at the first and third quartiles of the share, with intervals.
2. **Secondary models.** The same model per arm (H4), with the content-in-HTML flag as the exposure (H2), and with "any Declare rule passing" as the exposure (H3).
3. **Pre-specified subgroup.** Industry, reported but not tested for interaction; six industries at 33 sites each cannot support interaction tests, and the document says so now.
4. **Decision rule.** As in section 1: the interval against zero and against the meaningful effect, and the three outcomes "effect", "no effect at this size", "inconclusive".
5. **What is not done.** No feature selection after seeing outcomes; no new exposures after the data is in; no dropping of sites by outcome. Any analysis not in this section is labelled exploratory in the write-up.
6. **Aggregates only.** Published numbers are rates, coefficients, intervals and counts with their n; groups under 30 runs are suppressed, as in the GEO aggregates.

## 9. Ethics and safety

- **robots.txt and the agent fetchers' rules.** Before the first request to a site, the harness fetches `robots.txt` and evaluates its own user-agent and the four agent fetcher tokens with the site's own parser (`site/lib/robots.ts`). A site that disallows any of them for the task's paths is not run, even though the vendors say their fetchers may ignore the rules: this study does not. Crawl-delay is honoured.
- **Rate limits.** One run per host at a time; at least 2 seconds between requests to a host, more when robots.txt says so; at most 9 runs per site per arm per day; a site that answers a 429 or a 503 is paused for an hour and retried once, then dropped and logged.
- **No CAPTCHA solving.** A challenge or captcha ends the run as `wall`. The harness never retries with another user-agent, never uses a solving service, and the agent's prompt says to stop at any challenge.
- **No logins, no submits, no purchases.** Tasks never require an account. The form task stops before submit by construction (section 3), with the hard stop in the driver and the network layer, not only in the prompt.
- **No personal data, no real data typed.** Form values are synthetic and drawn from a fixed list (`benchmark/synthetic.json`): a made-up name, an `example.org` address, a fictional phone number in a reserved range. The agent is told it may type only values from the task and nothing it finds on a page.
- **Untrusted pages.** Page content is data, not instructions: the driver only allows the actions the task family needs, and any action the task does not need (navigation off the host, file upload, clipboard, downloads) is refused by the harness regardless of what the agent asks.
- **Aggregates only, no site names without opt-in.** The published dataset carries a hashed site id, the industry and the features; the pilot sites are named in this document for approval, and are named in the publication only if their owners agree in writing. The practice sites built for automation are the exception and are named.
- **Kill switch.** The harness checks for a file `benchmark/STOP` and the environment variable `BENCHMARK_STOP=1` before every model turn and every navigation, and exits within one step when either exists; a running cost total from `usage` stops the run set at the approved cap; three consecutive `wall` results on one site drop the site; three consecutive harness errors stop everything. The owner can stop the study from a terminal at any time with `touch benchmark/STOP`.
- **Data retention.** Logs keep URLs, tree reads, status codes, tokens and outcomes; screenshots are kept only for runs flagged for review during the pilot and are deleted after review; no page text is stored beyond the logs needed to grade, and those are not published.

## 10. What gets published

**Dataset.** One row per run, as JSON lines and CSV, under CC BY 4.0, alongside the GEO aggregates:

| Column | Meaning |
| --- | --- |
| `run_id`, `site_id` (hashed), `industry`, `rendering_cell`, `size_bucket` | The unit and its strata |
| `task_family`, `task_id` (hashed), `repeat` | The task and the repeat index |
| `arm`, `model_id`, `model_version_seen`, `harness_commit` | Exactly what ran |
| `started_at`, `duration_s`, `turns`, `input_tokens`, `cache_read_tokens`, `cache_write_tokens`, `output_tokens`, `cost_usd` | The run's cost |
| `success`, `failure_code`, `hard_stop` | The outcome |
| `f_unnamed_share`, `f_read_pass`, `f_act_pass`, `f_declare_pass`, `f_content_in_html`, `f_word_ratio`, `f_declare_any`, `f_clickable_noname`, `f_generic_names`, `f_dialogs_open`, `f_people_fail`, `f_interactive_nodes`, `f_page_bytes`, `f_response_ms`, `f_sitemap_pages` | The frozen features, start and target page each |

With it: `README.md` (columns, n, method, the model ids and the dates they ran), the selection list id and filters, the task templates, the grader, the analysis script, the seed, and the pre-registration (this document, at the commit it was approved). The code's license is still to be chosen for the repository as a whole; the dataset's is CC BY 4.0.

**Reproduction.** Clone the repository at the tagged commit; install; set the two API keys; `node benchmark/select.mjs` regenerates the sample from the committed list; `node benchmark/tasks.mjs` regenerates the tasks from the committed harvest; `node benchmark/run.mjs --arm A --pilot` runs the pilot; `node benchmark/analyse.mjs` reproduces every published number from the published rows. The model ids are pinned; a rerun on later models is a new study, not a reproduction, and the document says so.

## 11. Risks

- **Model drift between runs.** Vendors change models under the same id. Mitigation: all arms run inside one two-week window, the model id and the version string the API returns are recorded per run, and 10% of the runs are repeated at the end of the window as a drift check whose result is published.
- **Sites changing during the study.** Mitigation: the features are frozen at task creation and the page's hash is recorded; before each run the harness compares the hash of the start page and marks the run `site_changed` if it differs, and the task is regenerated once; a site that changes twice is dropped and replaced from the list, logged.
- **Agent randomness.** Three repeats per task; the publication reports the per-task agreement rate alongside the success rate, so a reader can see how much is noise.
- **Consent and terms.** Practice sites exist for this; government sites publish public information and allow crawling; every other site is run only where robots.txt allows it and never named without opt-in. A site owner who asks for removal is removed, and the rows are dropped from the published set.
- **Cost overrun.** The hard cap in the harness, the per-run budgets, and the pilot's measured cost before the full study.
- **The harness, not the page.** A failure caused by our driver would look like a site failure. Mitigation: the `harness` code, reruns, and arm E's hand-run comparison on five sites.
- **Sampling bias.** The population excludes sites that disallow agents, which may be the sites with the most to say; the publication states this on its first page.

## 12. Before anything runs

The order the owner set on 2026-11-30, each step gated on the one before:

1. The transparency page `/benchmark` is live on the site, with the official contact: an opt-out issue on the project repository, through a template that asks only for the domain. Done in code. An email alias may be added later.
2. The owner approves the ten-site list in section 2. Approved 2026-11-30.
3. The harness, the task generator and the grader are built and tested against local fixture pages only, with the kill switch, the three caps, the hard stops and the key redaction covered by tests, and a dry run on a locally served copy of this site. The fixture results go to the owner. **Built 2026-11-30** (`benchmark/`, `benchmark/README.md`): 32 tests pass without a key or a browser. The fixture run below used the scripted arm S (a fixed procedure that reads controls by name, no model) with the static driver (plain GETs, no script), 3 repeats, on two copies of a fixture shop: one with named links and labelled fields, one with icon-only links and unlabelled fields. Named: Find 3 of 3, Extract 3 of 3, Form 3 of 3, no hard stop. Nameless: Find 0 of 3 (`gave_up`, no link with a matching name), Extract 3 of 3 (the value is in the text either way), Form 0 of 3 (`gave_up`, no field found by name). A deliberate submit click ended the run as `stopped_at_submit` with the hard stop recorded. Tokens per run: none measured yet, because arm S calls no model and the sandbox the harness was built in has no key and no Chromium; the model arms are covered by tests against fake API clients. The first measured token counts come from the owner running `node run.mjs --arm A --tasks tasks/fixture-named.json --repeats 1` with a key (about 0.32 USD per run at the estimate, under 1 USD for the three tasks) before any live site. The dry run on a locally served copy of this site is also still to do on the owner's machine (`--driver browser`, `--checker http://localhost:3000`).
4. The first live run is on `books.toscrape.com` and `automationexercise.com` only, the two practice sites: three tasks, three repeats, arms A, B and F. The harness stops; the owner sees the results and the measured cost per run and per arm.
5. Only after that, the other eight sites, under the same caps.
6. The pilot report: measured cost per run, the failure taxonomy counts, and the full-study budget computed from measurement, for the owner's approval before anything else runs.

## Sources, checked 2026-11-30

- Anthropic, [pricing](https://platform.claude.com/docs/en/about-claude/pricing) (model rates, cache multipliers, the browser toolset's token overhead); [browser use tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/browser-use-tool); [vision](https://platform.claude.com/docs/en/build-with-claude/vision) (visual tokens per 28 by 28 patch).
- OpenAI, [pricing](https://platform.openai.com/docs/pricing); [computer use](https://developers.openai.com/api/docs/guides/tools-computer-use) (the browser and computer toolsets, the SDK driver shape).
- Google, [user-triggered fetchers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers) (the `Google-Agent` token evaluated in robots.txt); [Vertex AI generative AI pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing) (Gemini rates and the Computer Use tool's pricing rule). The Gemini Developer API pricing and computer-use pages did not render without a browser and are a stated gap.
- The robots.txt files of the twenty-one candidate sites named in section 2, fetched once each.
- This project: `docs/accessibility.md` (the rules that become features), ADR 0021 (the statistics), `site/lib/robots.ts` (the parser the harness reuses).
