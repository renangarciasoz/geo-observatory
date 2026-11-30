# 0028. Rendered checks hosted by the site: a function with a slim Chromium, or a small browser service

## Status

Proposed, 2026-11-30. Waiting for the owner's decision. Reverses point 3 of ADR 0025 (a server browser is a spike, not a default) as the product direction of 2026-11-30 requires (`docs/product.md`: zero install, no command in the UI). Nothing has been deployed and no cloud account, project, service or paid resource was created or changed for this record.

## Context

Six People rules (axe-core, contrast, target size, focus visible, focus obscured, reflow), the computed accessibility tree and WebMCP tools registered by script need a browser. ADR 0025 put them in the command line tool. The public product must run them itself, so the results page says "Coming soon" for them today (since this record) and the site needs a browser somewhere.

The spike in `spike/rendered/` is the same renderer the command line tool uses (`site/scripts/lib/render.mjs`) behind an HTTP endpoint, in two variants: **A**, a function handler with the slim Chromium (`@sparticuz/chromium`, 78 MB unpacked on the registry, through `playwright-core`, 14 MB), the shape of a Vercel function; **B**, a small service in Playwright's own container image with its full Chromium. Both carry the rules of this record's "Security" section. The renderer gained two options for this: a swappable browser launcher and a time cap that rejects instead of exiting the process.

## What was measured, and what was not

This sandbox has no Chromium, cannot install packages and cannot run containers, so **no timing was measured here**. The measurement script (`spike/rendered/measure.mjs`) prints the table below for a running variant; the owner runs it on a laptop, and a laptop number is a floor for a cloud number, not a substitute. The go/no-go lines of ADR 0025 stand: bundle under 250 MB, p95 under 30 s with a 20 s hard cap, peak memory under the plan's limit with headroom, the SSRF fixture passing, a rate limit of its own.

| Variant | Page | First request (cold) | p50 | p95 | Errors | Peak RSS |
| --- | --- | --- | --- | --- | --- | --- |
| A function, fresh process per request | to measure | | | | | |
| A function, warm | to measure | | | | | |
| B container, 1 vCPU, 2 GB | to measure | | | | | |

Known before measuring, from the registry and the vendors' pages (checked 2026-11-30):

- Bundle, variant A: `@sparticuz/chromium` 158.0.0 is 78.0 MB unpacked and `playwright-core` 1.65.1 is 14.0 MB, under Vercel's 250 MB uncompressed limit without the large-functions beta. The Chromium archive inside the package is compressed and unpacks on the first launch of an instance, which is where the cold start goes.
- Memory, variant A: the package's documentation, as Vercel quotes it, recommends 1,600 MB or more. Hobby functions are fixed at 2 GB and 1 vCPU; Pro allows 4 GB and 2 vCPU.
- Duration: a function may run 300 s on every plan; the cap here is 20 s.

### A lesson from the first run: a measurement where every run errors is not a measurement

The owner's first run of variant A on a Mac on 2026-11-30 returned 422 on 35 of 35 requests, with a p50 near 190 ms and a peak RSS of 129 MB: no browser ever started. The slim Chromium is a Linux x64 binary built for Lambda and Vercel and does not launch on macOS; the handler caught the launch error and answered 422, and the measurer timed the error path as if it were a check. That table was discarded. Three changes followed: the measurer prints every non-200 body and prints `INVALID: all runs failed` instead of a table when every run errors; the local runner launches the browser once before it listens and exits with the real error when Chromium cannot start on the OS; and variant A is measured inside a linux/amd64 container that matches the Vercel runtime (Node 22, `spike/rendered/Dockerfile.function`), with the plain-Mac path kept only as a smoke test on Playwright's full Chromium, labelled not representative of Vercel. The rule for every table in this record: a row whose error count equals its run count carries no timing.

### Vercel's Hobby plan against what a slim Chromium needs (checked 2026-11-30)

From the [Hobby plan page](https://vercel.com/docs/plans/hobby) and the [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines): included per month, 4 CPU-hours of Active CPU, 360 GB-hours of provisioned memory and 1 million invocations; functions run 300 s at most on Hobby; memory is fixed at 2 GB with 1 vCPU (the limits page). Exceeding an allowance pauses the team for 30 days. Neither page's text as fetched carries a non-commercial clause; the fair use page defers to Vercel's Terms of Service, which this record did not read. Against the need: the Chromium package's recommended 1,600 MB fits the 2 GB with 400 MB of headroom for Node and the page; the 20 s cap sits far under 300 s; at 4 s of CPU a check the CPU allowance covers about 3,600 checks a month and the memory allowance about 64,000. Two things to settle before relying on Hobby for a public product: whether the Terms allow it for this project, and whether a paused team is an acceptable failure mode for the site's other functions, since the pause is team-wide.

## Security, part of the spike, not later

- **SSRF on every subresource.** The renderer intercepts every request the page makes, the page itself included, and aborts any whose host is a private, loopback, link-local or metadata address or whose scheme is not http(s); the URL is also refused before the browser starts (`targetAllowed` in `spike/rendered/lib.mjs`, the same ranges as `site/lib/safeFetch.ts`). `spike/rendered/ssrf-fixture.html` embeds a metadata-address image, a loopback image, a private-range image, an internal iframe, a scripted fetch to the metadata service and a delayed redirect to loopback; the check passes when the page reports every one blocked and the redirect never runs. The check is on the host name as written; a hostname that resolves to a private address is the one gap, closed on Vercel and Cloud Run by the platform's own egress rules and in a container by a DNS resolver that refuses private answers (to configure if B is chosen).
- **Time cap.** 20 s per check, enforced inside the renderer; the browser is closed and nothing is returned. The command line tool keeps its 30 s.
- **Rate limits.** 3 rendered checks per client address per minute and 2 browsers at a time per process; a check costs seconds of CPU and about 2 GB for its duration, so the page check's 10 per minute would be too generous.
- **Nothing stored.** The endpoint returns the tree counts, the WebMCP result and the People results and discards the DOM; it logs status codes and durations, never a URL's content. The same ADR 0005 rule as the page check.
- **Isolation.** No cookies carried, no downloads, dialogs dismissed, one context per check, the browser closed after every check (the function) or after every check with a fresh context (the service).

## The options, with the vendors' current pricing and limits

Prices are USD, from each vendor's page on 2026-11-30, with the URL. The per-check assumption for every column: 10 s of instance time, 4 s of active CPU, 2 GB of memory, one request. Monthly cost at 1,000, 10,000 and 100,000 checks, compute only; data transfer is small (a page's resources are fetched by the browser, the response is a few KB).

### A. Vercel function, slim Chromium (the site's own host)

Source: [Fluid compute pricing](https://vercel.com/docs/functions/usage-and-pricing) and [limits](https://vercel.com/docs/functions/limitations). Billing is active CPU time plus provisioned memory time plus invocations; region iad1 is the cheapest at $0.128 per CPU-hour and $0.0106 per GB-hour; invocations $0.60 per million on Pro.

- Per check: CPU 4 s = $0.000142; memory 2 GB × 10 s = $0.000059; invocation $0.0000006; about **$0.0002**.
- Hobby: 4 CPU-hours, 360 GB-hours and 1 million invocations included per month, then the team is paused for 30 days. At 4 s of CPU a check, the CPU allowance covers about 3,600 checks a month. Vercel's page says a paused Hobby team "doesn't resume on its own".
- Pro: billed on demand against the monthly usage credit; the seat price is on Vercel's pricing page, not read for this record.

| Checks a month | Hobby | Pro, usage only |
| --- | --- | --- |
| 1,000 | $0, inside the allowance | $0.20 |
| 10,000 | not possible: the CPU allowance ends near 3,600 and the team is paused | $2.02 |
| 100,000 | not possible | $20.20 |

Limits that matter: 2 GB / 1 vCPU on Hobby, exactly the floor the Chromium package recommends; 250 MB bundle, met; one region by default; the first request on a new instance pays the unpack and launch, which is the number to measure.

### B. A small browser service, called by the site

**Cloud Run** ([pricing](https://cloud.google.com/run/pricing), request-based billing, us-central1): CPU $0.000024 per vCPU-second and memory $0.0000025 per GiB-second while a request is being handled, $0.40 per million requests, rounded up to 100 ms; scales to zero, so nothing is paid between checks. The page lists a monthly free tier whose figures did not come through in the text fetched for this record; verify them before deciding.

- Per check at 1 vCPU and 2 GiB for 10 s: CPU $0.00024, memory $0.00005, request $0.0000004; about **$0.0003**.

| Checks a month | Cloud Run, before the free tier |
| --- | --- |
| 1,000 | $0.29 |
| 10,000 | $2.90 |
| 100,000 | $29.00 |

Limits that matter: a container of any size, so Playwright's full Chromium in Playwright's own image; concurrency per instance set by us (one check per instance keeps memory predictable); a cold start when scaled to zero, which is the number to measure, or a minimum instance at the idle rate ($0.0000025 per vCPU-second, about $6.50 a month for 1 vCPU) to avoid it.

**Fly.io** ([pricing](https://fly.io/docs/about/pricing/)): Machines billed by the second while running, no platform fee, a Free plan with $5 of usage a month, a `shared-cpu-1x` Machine with 256 MB at $2.19 per 30 days and with 512 MB at $3.69; the full per-size table did not come through in the text fetched for this record, so the 2 GB price below is not verified. One Machine handles checks one at a time: at 10 s each, about 259,000 a month, so every column fits one Machine; with auto-stop the bill follows running seconds.

| Checks a month | Fly.io, one 2 GB shared Machine |
| --- | --- |
| 1,000 to 100,000 | one Machine, about $10 to $15 a month always on by the pattern of the sizes that were read (verify); less with auto-stop |

### C. A hosted browser vendor (Browserless), for comparison only

Source: [Browserless pricing](https://www.browserless.io/pricing). Units are browser time, about 30 s each (1,000 units for about 8 hours); a 10 s check is one unit. Free: 1,000 units, 2 concurrent browsers, 2-minute sessions. Prototyping $25 a month: 20,000 units. Starter $140 a month: 180,000 units. Yearly prices.

| Checks a month | Browserless |
| --- | --- |
| 1,000 | $0 |
| 10,000 | $25 |
| 100,000 | $140 |

Not proposed: the page under test would be sent to a third party, which ADR 0005 and point 5 of ADR 0025 rule out; the plans store sessions and replays for 1 to 90 days, against "nothing stored"; and the product bundles captcha solving and proxies, which this project will never use. Listed so the comparison is complete.

## Proposal

1. Measure A and B on the owner's machine with `spike/rendered/measure.mjs` and fill the table above; run the SSRF fixture against both.
2. If A passes the go/no-go lines, including a cold start the results page can wait for, ship A: one host, no second deployment, no secret between services, and the cost is cents until the site is far past its current traffic. The Hobby allowance covers a few thousand checks a month; past that the plan question is the owner's.
3. If A fails on cold start or memory, ship B on Cloud Run with request-based billing, one check per instance, a shared secret between the site and the service, and a private DNS rule; the cost at 100,000 checks is about $29 a month before the free tier.
4. In either case: the rendered audits replace "Coming soon" one rule at a time as they pass the dogfooding job; the score's People category gains them with the weights already published (ADR 0027); site runs stay static (ADR 0025, point 6).

The decision, and any account or plan change, is the owner's. Nothing runs until then.
