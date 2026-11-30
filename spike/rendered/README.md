# Spike: rendered checks hosted by the site

The code behind ADR 0028. Two variants of the same thing: the site's own renderer (`site/scripts/lib/render.mjs`: axe-core, focus, obscured, reflow, the computed tree, WebMCP after load) behind an HTTP endpoint, with the request policy on every subresource, a 20 s cap, a rate limit of 3 per address per minute, a concurrency cap of 2 per process, and nothing kept. For contributors; nothing here is deployed, and nothing here creates a cloud resource.

- **Variant A, the function:** `function.mjs` is a fetch-style handler with the slim Chromium (`@sparticuz/chromium` through `playwright-core`), the shape an `app/api/render/route.ts` would wrap. `function-local.mjs` serves it on port 8788, launches the browser once before listening and exits with the real error if it cannot start; `FRESH=1` runs every request in a new process, the closest a machine gets to a cold start.
- **Variant B, the service:** `service.mjs` is a small HTTP server with Playwright's full Chromium, on port 8787, and `Dockerfile` packages it in Playwright's own image. `LAUNCH=slim` runs the same server on the slim Chromium instead.

The slim Chromium is a Linux x64 binary built for Lambda and Vercel. It does not start on macOS, which is why the first run of this spike returned 422 on every request with a browser that never launched (the lesson is in ADR 0028). Variant A is measured inside a linux/amd64 container; on a Mac the only direct run is a smoke test with Playwright's full Chromium, labelled as not representative of Vercel.

## Before measuring

Two things must be running on the Mac, each in its own terminal, and they stay up for every variant:

Terminal 1, a built copy of the site, with the loopback flag so the checker and the renderer may fetch it:

```bash
cd site \
  && npm run build \
  && ALLOW_LOCAL_TARGETS=1 npm start
```

Terminal 2, the benchmark fixtures:

```bash
cd benchmark \
  && npm run fixtures
```

Then, once, the spike's dependencies and the bundle sizes:

```bash
cd spike/rendered \
  && npm install \
  && npx playwright install chromium \
  && node measure.mjs --bundle
```

`measure.mjs` waits up to two minutes for the variant's health endpoint before the first timed request, prints every non-200 body, and prints `INVALID: all runs failed` instead of a table when every run errors.

## Variant A in the container (the measurement that counts)

The container is Node 22 on linux/amd64 with the slim Chromium, 2 GB and 1 CPU like a Hobby function. From the repository root:

Terminal 3, build once, then run the warm variant:

```bash
docker build --platform linux/amd64 -f spike/rendered/Dockerfile.function -t geo-rendered-function . \
  && docker run --rm --platform linux/amd64 -p 8788:8788 -m 2g --cpus 1 \
    -e ALLOW_LOCAL_TARGETS=1 --add-host=host.docker.internal:host-gateway geo-rendered-function
```

Terminal 4, the measurer, with the container's URL list (inside the container, `localhost` is the container, so the pages are reached through the Docker host alias):

```bash
cd spike/rendered \
  && node measure.mjs --base http://127.0.0.1:8788 --label "A function, container, warm" --urls urls.container.txt --runs 10
```

Then stop terminal 3 and start the fresh-process variant, which pays the Chromium unpack and launch on every request:

```bash
docker run --rm --platform linux/amd64 -p 8788:8788 -m 2g --cpus 1 \
  -e ALLOW_LOCAL_TARGETS=1 -e FRESH=1 --add-host=host.docker.internal:host-gateway geo-rendered-function
```

```bash
cd spike/rendered \
  && node measure.mjs --base http://127.0.0.1:8788 --label "A function, container, fresh process" --urls urls.container.txt --runs 5
```

On Apple Silicon the x64 container runs under emulation, so its numbers are slower than Vercel's hardware; they are an upper bound, and the fresh-process cold start is the one to compare with the go/no-go line.

## Variant B in the container

Terminal 3:

```bash
docker build -f spike/rendered/Dockerfile -t geo-rendered . \
  && docker run --rm -p 8787:8787 -m 2g --cpus 1 \
    -e ALLOW_LOCAL_TARGETS=1 -e RENDER_TOKEN=local --add-host=host.docker.internal:host-gateway geo-rendered
```

Terminal 4:

```bash
cd spike/rendered \
  && RENDER_TOKEN=local node measure.mjs --base http://127.0.0.1:8787 --label "B container, 1 vCPU 2 GB" --urls urls.container.txt --runs 10
```

## Smoke test on the Mac, not representative of Vercel

Playwright's full Chromium on macOS, to check the handler and the policy end to end without Docker. The numbers say nothing about a Vercel function:

Terminal 3:

```bash
cd spike/rendered \
  && ALLOW_LOCAL_TARGETS=1 LAUNCH=full node function-local.mjs
```

Terminal 4:

```bash
cd spike/rendered \
  && node measure.mjs --base http://127.0.0.1:8788 --label "A function, Mac smoke test, not representative of Vercel" --runs 3
```

The rate limit in the code is the same one a deployment would have, so a run of 10 checks takes a few minutes; `RESPECT_RATE=1` makes the measurer wait between checks instead of counting 429s as errors.

## The SSRF test

Copy `ssrf-fixture.html` into `benchmark/fixtures/site/` and add its URL to the list. The check passes when the result comes back with `people` and `tree` while the page's `loaded:` line shows only `blocked` entries: the renderer aborts every request to a private, loopback, link-local or metadata address, the frame and the script's fetch included, and the 60 s redirect never runs because the cap ends the check first.

Each measurer run prints a markdown table; paste the rows into the ADR's results table with the machine, the container platform and the date.

## What is not here

A deployment, an account, a project or a paid resource on any provider. The ADR compares providers on their published pricing and limits with dates; the decision is the owner's.
