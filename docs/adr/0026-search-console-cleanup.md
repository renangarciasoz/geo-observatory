# 0026. Search Console cleanup: filters out of URLs, crawlable noindex results, every old URL answers

## Status

Accepted, 2026-11-30. Amends the robots.txt and noindex rows of ADR 0022.

## Context

Search Console's Page indexing report for the site (2026-11-30, three days after launch; sitemap of 22 URLs) lists three reasons for pages not indexed: "Alternate page with proper canonical tag" (3), "Page with redirect" (1) and "Crawled - currently not indexed" (13). Nothing blocked by robots.txt, no 404, no server error. The site itself had four habits that create such rows or will create them as it grows:

1. Every post's tag chips linked to `/posts?tag=<tag>`: 37 tags, so 37 URLs that serve the posts index with its canonical on `/posts`. Each one Google finds is an "alternate page with proper canonical tag". Harmless, and noise that grows with every tag.
2. The home page's three sample cards and the site overview linked to results pages (`/check?url=...`, `/site?domain=...`) like ordinary pages. A result belongs to the page being checked; it is `noindex` and should not be crawled from our links.
3. robots.txt disallowed `/check`, `/site?` and `/design` as well as `/api/`. Google's documentation says a crawler cannot read a `noindex` on a page it may not fetch, so a disallowed results URL that Google learns about from a link elsewhere would show as "blocked by robots.txt" or be indexed from the link text alone, with the `noindex` never seen.
4. Nothing recorded which URLs had ever existed, so a renamed route could become a 404 without anyone noticing. Two API paths could answer 5xx (an unreachable target returned 502; a thrown error in a handler returned the framework's 500), and the per-post Open Graph image could fail for an unknown slug.

## Decision

- **Filters live in the URL fragment, not the query string.** The posts index reads `/posts#tag=length&platform=chatgpt` on load and writes the fragment when a button is pressed; tag chips in posts link to `/posts#tag=<tag>`. Search engines drop the fragment, so every filter link is a link to `/posts` and no filter creates a crawlable URL. The old `?tag=` form still answers 200 with the canonical on `/posts`, and the page rewrites it to the fragment on load, so links published before the change keep working. The alternative, real tag pages at `/posts/tag/<slug>` for tags with three or more posts, was rejected for now: 31 of the 37 tags have one or two posts, the six that have three or four would be a page of three cards and a paragraph, and the site's own data says short pages are not what AI answers lean on. Revisit when a tag has six or more posts.
- **Links to results carry `rel="nofollow"`:** the sample cards on the home page, the "check the whole site" and "back to the site overview" links on a result, the per-page links in the site overview. A test reads every component and post and fails on a results link without it, or on any link to `/posts?`. Google's documentation offers `robots.txt` for links within a site; that cannot be used here because the results pages must stay crawlable for their `noindex` to be read, so `nofollow` is the tool that remains.
- **robots.txt disallows only `/api/`.** The results pages and the design page are kept out of indexes by their `noindex` meta tag alone. They are static shells: the check runs in the visitor's browser against `/api/check`, which stays disallowed, and Google's renderer does not fetch resources that robots.txt blocks, so a crawl of a results URL costs nothing on the server. A test asserts the rule list and that no `noindex` page is disallowed.
- **Every URL that ever existed is listed** in `site/lib/legacyUrls.ts` with the status it must answer: 200 for pages that exist, 308 with a target for the five original finding URLs. A unit test checks the list against the routes and the redirects in `next.config.ts`; `npm run check:urls` fetches each one against a running site and fails on anything but the recorded answer, and in CI it runs after the build. Against production it also checks that the bare domain redirects to `www`. Paths that were never published (`/llms.txt`, markdown twins) are listed as such so nobody adds a redirect for a URL that never existed.
- **Nothing we control answers 5xx.** An unreachable target is a 422 with the same error code as before, not a 502. A thrown error in `/api/check` or `/api/site` answers 422 with a plain message and logs only the error's name, never the URL or the page (ADR 0005). The per-post Open Graph image builds only the slugs that exist (`dynamicParams = false`, so an unknown slug is a 404) and falls back to a title-only image if the key number cannot be read.
- **Every page has a self-referencing canonical through `pageMetadata({ path })`** with its own route, utility pages included; a page that is not indexable says so with `index: false`. A test walks every `page.tsx` and fails on anything in between. The printable report gained its canonical this way.
- **`docs/search-console.md`** explains each status in Google's words, which ones are expected for this site and why, the monthly routine, how to export example URLs, and why the "All submitted pages" view is the health signal rather than the total.

## Consequences

- The filter state is still linkable (`/posts#tag=length`) and still survives the back button, but the posts page no longer reads `searchParams`, so it is fully static with one URL.
- "Alternate page with proper canonical tag" rows stop growing from our own links. Existing rows for `?tag=` URLs stay until Google recrawls them and finds no link; they are expected, not errors.
- Search Console cannot show "blocked by robots.txt" for a results page anymore; a results URL it learns about shows as "excluded by noindex tag", which is the intended state.
- A renamed or removed route fails the unit test unless the old path is added to the legacy list with a redirect; the live check catches a deploy that breaks one.
- A defect in the API now answers 422 to a browser that would otherwise have seen a 500; the message says the fault is ours. The status code is a compromise chosen so crawlers never slow down on this site for a fault in a check.
- `tests/routes.test.ts`, `tests/robotsFile.test.ts`, `tests/canonical.test.ts`, `tests/legacyUrls.test.ts`, `scripts/url-check.mjs`, `lib/legacyUrls.ts`.
