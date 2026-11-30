# Spike: rendered checks hosted by the site

The code behind the proposal in ADR 0028. Two variants of the same thing: the site's own renderer (`site/scripts/lib/render.mjs`: axe-core, focus, obscured, reflow, the computed tree, WebMCP after load) behind an HTTP endpoint, with the request policy on every subresource, a 20 s cap, a rate limit of 3 per address per minute, a concurrency cap of 2 per process, and nothing kept. For contributors; nothing here is deployed, and nothing here creates a cloud resource.

- **Variant A, the function:** `function.mjs` is a fetch-style handler with the slim Chromium (`@sparticuz/chromium` through `playwright-core`), the shape an `app/api/render/route.ts` would wrap. `function-local.mjs` serves it on port 8788; `FRESH=1` runs every request in a new process, the closest a laptop gets to a cold start.
- **Variant B, the service:** `service.mjs` is a small HTTP server with Playwright's full Chromium, on port 8787, and `Dockerfile` packages it in Playwright's own image. `LAUNCH=slim` runs the same server on the slim Chromium instead.

## Measure

Install, then start a built copy of the site with `ALLOW_LOCAL_TARGETS=1 npm start` in `site/` and the fixtures with `npm run fixtures` in `benchmark/`:

```bash
cd spike/rendered \
  && npm install \
  && npx playwright install chromium \
  && node measure.mjs --bundle
```

Then, one variant at a time, with `ALLOW_LOCAL_TARGETS=1` in the environment of both the variant and the measurer:

```bash
ALLOW_LOCAL_TARGETS=1 FRESH=1 node function-local.mjs \
  && ALLOW_LOCAL_TARGETS=1 node measure.mjs --base http://127.0.0.1:8788 --label "A function, cold" --runs 5
```

```bash
ALLOW_LOCAL_TARGETS=1 node function-local.mjs \
  && ALLOW_LOCAL_TARGETS=1 node measure.mjs --base http://127.0.0.1:8788 --label "A function, warm" --runs 10
```

```bash
docker build -f spike/rendered/Dockerfile -t geo-rendered . \
  && docker run --rm -p 8787:8787 -m 2g --cpus 1 -e ALLOW_LOCAL_TARGETS=1 -e RENDER_TOKEN=local --add-host=host.docker.internal:host-gateway geo-rendered \
  && RENDER_TOKEN=local node spike/rendered/measure.mjs --base http://127.0.0.1:8787 --label "B container, 1 vCPU 2 GB" --runs 10
```

Inside the container, `localhost` is the container, so the URL list needs `host.docker.internal` in place of `localhost` and `127.0.0.1` for that run. The rate limit in the code is the same one a deployment would have, so a run of 10 checks takes a few minutes; `RESPECT_RATE=1` makes the measurer wait between checks instead of counting 429s as errors.

The SSRF test: serve `ssrf-fixture.html` from the fixtures server (copy it into `benchmark/fixtures/site/`) and check the result's `people` and `tree` came back while the page's `loaded:` line shows only `blocked` entries; the renderer aborts every request to a private, loopback, link-local or metadata address, the frame and the script's fetch included, and the 60 s redirect never runs because the cap ends the check first.

Each measurer run prints a markdown table; paste the rows into the ADR's results table with the machine and the date.

## What is not here

A deployment, an account, a project or a paid resource on any provider. The ADR compares providers on their published pricing and limits with dates; the decision is the owner's.
