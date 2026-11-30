# The agent task benchmark harness

The code for `docs/benchmark/design.md`. Nothing here runs against a site that is not named in a task file you pass by hand, and nothing runs at all while `benchmark/STOP` exists or `BENCHMARK_STOP=1` is set. For contributors; a visitor of the site never needs any of this.

## What is here

```text
run.mjs            the harness: caps, kill switch, robots.txt, budgets, one row per run (results/)
tasks.mjs          the task generator: one Find, one Extract and one Form task per site, with gold answers
grade.mjs          the grader: success from the reported fields and the driver's state, one failure code
arms/claude.mjs    arms A and C (Claude, browser use toolset) and F (Claude, fetch only)
arms/openai.mjs    arm B (GPT-6.2 Sol, Responses API with function tools)
arms/scripted.mjs  arm S: a fixed procedure, no model, for fixtures and tests
lib/driver.mjs     the Playwright driver: user-agent, request policy, submit hard stops, no downloads
lib/staticDriver.mjs  the same interface over plain GETs and linkedom, no browser, no script
lib/pageScript.mjs the page scan both drivers run: roles, names and references, tagged like the browser tool
lib/policy.mjs     the hard stops as pure functions: submit controls, Enter in a form, the request policy, walls
lib/robots.mjs     robots.txt for the harness token and the four agent fetchers, crawl-delay
lib/spend.mjs      usage to USD, the pilot, daily and per-run caps, results/spend.jsonl
lib/redact.mjs     key redaction on everything written
lib/kill.mjs       the kill switch
lib/harvest.mjs    page harvest for the task generator
fixtures/          two copies of a small fixture shop (named controls, nameless controls) and a static server
tests/             node --test, no key and no browser needed
synthetic.json     the only values the form task ever types
```

## Install

```bash
cd benchmark \
  && npm install \
  && npx playwright install chromium
```

Node 22.18 or newer: the harness imports the site's robots.txt parser from `site/lib/robots.ts` directly.

## Tests

```bash
npm test
```

32 tests: redaction, the three caps and the ledger, the kill switch, robots.txt, the hard stops and the request policy, the grader, the task generator and the scripted arm end to end on the fixtures (with the static driver), and the two model arms against fake clients (the browser toolset contract, the batch halt rule, the Responses function-call loop, the usage sums, the cap stop). The fixture tests start the fixture server on port 4173.

## The fixture run

```bash
npm run fixtures            # one terminal: the fixture shop at http://127.0.0.1:4173/named/ and /unnamed/
ALLOW_LOCAL_TARGETS=1 node tasks.mjs --origin http://127.0.0.1:4173/named/ --id fixture-named --industry commerce --named
ALLOW_LOCAL_TARGETS=1 node run.mjs --arm S --tasks tasks/fixture-named.json --tasks tasks/fixture-unnamed.json --driver static --repeats 3
```

`ALLOW_LOCAL_TARGETS=1` opens the loopback address only, the same flag the site's CI uses. With Chromium installed, `--driver browser` runs the same tasks through Playwright. With a key in `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`, `--arm A`, `--arm B`, `--arm C` or `--arm F` run a model; the caps apply from the first turn, and `results/spend.jsonl` keeps every run's cost. Arm F and the features step need the site's checker: `--checker http://localhost:3000` with a built site started with `ALLOW_LOCAL_TARGETS=1`, or the production site for public pages.

The committed task files `tasks/fixture-named.json` and `tasks/fixture-unnamed.json` are the generator's output on the fixtures; task files for live sites are not committed.

## Live runs

Only in the order of design section 12, and only after the owner writes "go live" for each step. Before a live run the harness fetches the site's robots.txt and refuses any path disallowed for its own token or for ChatGPT-User, Claude-User, Perplexity-User or Google-Agent; waits at least 2 seconds between requests to a host, more when the file says so; refuses the run if the pilot or daily cap would be passed; and aborts a run at three times its arm's estimate. `touch benchmark/STOP` stops everything within one step.

## What a row carries

The columns of design section 10 (`run_id`, hashed `site_id`, industry, task family and id, repeat, arm, model id and the version string the API returned, harness commit, timing, turns, the four token counts, `cost_usd`, success, failure code, hard stop) plus the driver kind, the hard stops seen, the report the agent made, pages visited and whether the start page changed since the task was made. Every row passes through the key redaction before it is written.
