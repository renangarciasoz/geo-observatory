# 0015. Site mode: discover on the server, crawl and keep the run in the browser

## Status

Accepted. Revised twice on 2026-11-28: the first version checked at most 25 pages inside one server request; the second moved the checking to the browser; this one adds link following, the saved run, and the site overview.

## Context

Checking one page at a time is slow for a site with a hundred of them. A site check should answer "which of my pages are blocked, and which fail the data-backed checks" without turning the checker into a crawler that can be pointed at someone else's server.

The first version did the whole run in one `POST /api/site`: discovery plus up to 25 page checks, three in flight, inside a 45 s budget. A serverless function on Vercel has a hard 60 s limit, so the cap was forced by the platform, not by the product, and one long request shows nothing until it ends. The second version moved the checks to the browser but still only checked the sitemap, re-ran from scratch every time the visitor came back to the page, and sent them to a different page to see a page's problems. The owner asked for the whole site, an overview with a site-level summary, per-page detail without leaving the page, and a run that is checked once and can be looked at again.

## Decision

The server finds pages and checks one page per request. The browser owns the run.

`POST /api/site` with a domain (`site/app/api/site/route.ts`, helpers in `site/lib/site.ts`) does discovery only:

- Pages come from the sitemap: `/sitemap.xml` and the `Sitemap:` lines in robots.txt, fetched in parallel; a sitemap index is followed up to five child sitemaps deep. If no sitemap yields URLs, the home page's same-site links are used, home page first.
- Same site only (`www.` and the bare host count as one site), assets skipped, duplicates removed, order kept, up to 2,000 URLs.
- robots.txt and llms.txt are read once per host, and the robots.txt AI-crawler verdict for the site root comes back with the discovery.
- The whole discovery is capped at 25 s and always answers. Rate limit: 10 discoveries per 10 minutes per client address.

`GET /api/check?url=...&site=1` is the ordinary page check plus one field, `links`: the page's same-site links (no query strings, no assets, at most 300), so the browser can follow them. Nothing else changes; a page's row in the site view matches what `/check` shows for it. The `site=1` bucket allows 2,000 page checks per 10 minutes per client address.

The browser (`site/lib/siteRunner.ts`, `site/lib/siteStore.ts`, `site/components/site/SiteClient.tsx`):

- Starts from the URL the visitor typed (checked first, with their question if any), then the sitemap, then every link found on every checked page, three at a time. Links with a query string are never followed, so faceted navigation cannot make the run endless. The run stops at 2,000 pages and says so.
- Saves the run in localStorage under the host, after every page (throttled) and at the end: per-page summaries (status, title, word count, blocker ids with evidence, failing check ids with the note), the queue still to go, and the discovery facts. Same try/catch rules as the page history (ADR 0013); ten hosts are kept. Nothing is stored server side (ADR 0005).
- Coming back to `/site` for that host shows the saved run instead of running again. An unfinished run (closed tab, Stop) has a Resume button that continues from the saved queue; "Check again" clears it and starts over.
- The page shows, in this order: the site line, the page the visitor typed, the site overview, the robots.txt verdict, what to improve grouped by rule or check and sorted by pages affected (each group lists its pages with the evidence), and every page as an expandable row with its blockers and failing checks. The full single-page check opens in a new tab, so the run is never left.

The site line follows ADR 0012: counts, never a score. "Blockers: X of N pages affected · Data-backed checks: Y of M pages pass all". A page that could not be fetched counts as blocked.

A URL typed on the home page goes to the site run (`/site?url=...`), not to the single-page check. The single-page check stays at `/check` for the rows, the draft mode, and the printable report; its results page links back to the saved site run for its host.

## Consequences

- A 1,000-page site is checked in full at about three pages a second when the host is fast. Each page check is one serverless invocation; the per-address bucket of 2,000 per 10 minutes and the 2,000-page cap bound the cost.
- A saved run is a snapshot: it does not refresh on its own. The page shows when it was checked and offers "Check again".
- localStorage holds about 300 bytes per page, so a 2,000-page run is under 1 MB; quota failures are swallowed and the run still shows until the tab closes.
- The rate limits are in memory per instance (ADR 0010), so they are soft limits on Vercel.
- `tests/site.test.ts` covers sitemap parsing, link extraction, crawl candidates, the discovery limit and the worker pool; `tests/siteStore.test.ts` covers the saved run, its host key, the host limit, broken entries, storage failures and the site line; `tests/ratelimit.test.ts` covers the buckets. `site/scripts/site-probe.mjs` times a host's robots.txt, llms.txt, sitemap and home page when discovery is slow.
