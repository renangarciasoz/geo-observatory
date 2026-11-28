# 0015. Site mode limits

## Status

Accepted

## Context

Checking one page at a time is slow for a site with a hundred of them. A site check should answer "which of my pages are blocked, and which fail the data-backed checks" in one go, without turning the checker into a crawler that can be pointed at someone else's server.

## Decision

`POST /api/site` with a domain (`site/app/api/site/route.ts`, helpers in `site/lib/site.ts`):

- Pages come from the sitemap: the `Sitemap:` lines in robots.txt first, then `/sitemap.xml`. A sitemap index is followed two child sitemaps deep. If no sitemap yields URLs, the home page's same-site links are used, home page first.
- At most 25 pages, same site only (`www.` and the bare host count as one site), assets like PDFs and images skipped. Everything past the cap is counted as skipped and said on the page.
- Three fetches in flight at a time, 45 seconds for the whole run. Pages still queued when the budget runs out are reported as skipped, and the result says the time budget was hit. The route declares `maxDuration = 60` for Vercel.
- Discovery (robots.txt, llms.txt, sitemap and the home page) runs in parallel under a 20 s cap, and the response always goes out by 52 s with the pages that finished, flagged as timed out. The browser stops waiting at 75 s with a message. (The first version ran discovery in series with no cap, so a slow host could hold the request well past a minute; fixed 2026-11-28, with `site/scripts/site-probe.mjs` to time a host's responses.)
- robots.txt and llms.txt are fetched once per host and shared by every page check.
- Every fetch goes through the same `safeFetch` path as a single check: SSRF address rules, default ports only, redirect limit, size caps.
- Rate limit: 2 site checks per 10 minutes per client address, in its own bucket, on top of the per-page bucket.
- The response holds per-page summaries only (status, word count, which rules fired, which checks fail) and the same grouped by rule and by check. No page text, nothing stored.
- Each page check runs the same code as a single check (`site/lib/checkPage.ts`), so a page's row in the site view matches what `/check` would show for it.

## Consequences

- A site with 1,000 pages gets a sample, not an audit. The 25 pages are the sitemap's first entries, which is usually the most important ones, and the page says how many were skipped.
- A slow site may hit the 45 s budget after a handful of pages. The run still returns what it has.
- The rate limit is in memory per instance (ADR 0010), so it is a soft limit on Vercel.
- `tests/site.test.ts` covers sitemap parsing, link extraction, the cap and the worker pool.
