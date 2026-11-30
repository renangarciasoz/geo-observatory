# Search Console: what the Page indexing report says about this site

How to read Google's Page indexing report for `www.geo-observatory.com`, which rows are expected here and why, what to do once a month, and how to get example URLs out of it. The decisions behind the site's side are in [ADR 0026](adr/0026-search-console-cleanup.md); the tagged changes are in [seo-geo.md](seo-geo.md).

Sources, all checked 2026-11-30:

- Google, [Page indexing report](https://support.google.com/webmasters/answer/7440203) (the report, its filters, the export, the validation flow).
- Google, [How HTTP status codes affect Google's crawlers](https://developers.google.com/search/docs/crawling-indexing/http-network-errors).
- Google, [Block Search indexing with noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
- Google, [JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).
- Google, [Qualify your outbound links](https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links).

## The health signal is the "All submitted pages" view

The report's summary counts every URL Google knows about, including ones it found through links we never meant as pages (a tag filter, a result for someone's page). Google's own filter definition: "**All submitted pages** - Show only URLs listed in a sitemap or sitemap index that was submitted using either the Sitemaps report or a robots.txt file on your site." The sitemap lists exactly the pages we want indexed (22 URLs on 2026-11-30: the home page, the posts index, the methodology, about, glossary, benchmark and site check pages, and sixteen posts). So the question "is the site healthy" is answered by switching the view to **All submitted pages** and reading that chart: every submitted URL should be indexed, and any submitted URL under a "not indexed" reason is the thing to look at.

The total view is still worth a glance for one thing: a reason that should never appear for this site (a 404, a server error, "blocked by robots.txt" on a page) shows there first.

Google also says, for small sites: "If your site has fewer than 500 pages, you probably don't need to use this report"; a `site:` search for the home page and a post tells most of the story.

## The report on 2026-11-30

| Reason | Source | Pages | Expected here? |
| --- | --- | --- | --- |
| Alternate page with proper canonical tag | Website | 3 | Yes. See below. |
| Page with redirect | Website | 1 | Yes. See below. |
| Crawled - currently not indexed | Google systems | 13 | Needs the example list; see below. |

No "not found (404)", no "server error (5xx)", no "blocked by robots.txt", no "duplicate without user-selected canonical". The site went live on 2026-11-28; Google: "It can take a week or so for Google to start crawling and indexing a new page or site."

### Alternate page with proper canonical tag (3)

Google's reading: the URL carries a canonical that names a different URL, and Google agrees; the canonical page is the one indexed. Google lists it among the good reasons for a URL not to be indexed: "It's fine for a URL not to be indexed for the right reasons - for example, an expected robots.txt rule on your site, a noindex tag on the page, a duplicate URL, or a 404 for a page that you've removed and have no replacement for."

On this site a URL ends up here when it is a variant of a page: a tag filter (`/posts?tag=...`, canonical `/posts`), a site run (`/site?domain=...`, canonical `/site`), a result (`/check?url=...`, canonical `/check`), or the same path on `http` or without `www`, which redirects. Expected, and nothing to fix on the page. One more cause, for rows from before 2026-11-30: a page crawled while every canonical named the typo host (see "Incident" below); those rows go away after a recrawl. Since 2026-11-30 filters live in the URL fragment and every link to a result carries `rel="nofollow"` (ADR 0026), so no new variants arrive from our own links; the three listed stay until Google recrawls them and finds no link, which the report shows as the row shrinking.

What would not be expected: a sitemap URL in this row. That would mean one of our pages names another page as canonical, which the no-JS check and the canonical test guard against.

### Page with redirect (1)

The URL answers a redirect and Google indexes the target instead. Google: "Google follows the redirect, and Google systems use the redirect as a strong signal that the redirect target should be processed", for 301 and equally for 308. Expected for the five original finding URLs (`/length`, `/seo`, `/formats`, `/platforms`, `/page-types`, now under `/posts/`) and for the bare domain and `http`, which redirect to `https://www.`. The one listed is almost certainly one of those; the export says which.

Not expected: a sitemap URL in this row, which would mean the sitemap lists a URL that redirects. The sitemap is built from the same route list the pages use, so this would be a deploy on the wrong host (it happened once, [seo-geo.md](seo-geo.md), phase 1, the origin row).

### Crawled - currently not indexed (13)

Google's full definition: "The page was crawled by Google but not indexed. Google doesn't index all pages across the web, so this is a common message for many sites and doesn't necessarily indicate an issue that needs attention. If you see this message for important pages, use the URL Inspection tool and other tools to diagnose if there are any issues on your site that are preventing the pages from appearing, such as if you've blocked them from our crawlers."

Thirteen is more than half of the sitemap, so this row needs the example list before any conclusion. Four readings, in the order to check them:

1. **They were crawled while the canonicals named the typo host** (see "Incident" below). Check: the last crawl date in the export is before 2026-11-30. Expected; request a recrawl of the home page and the posts index and compare next month.
2. **They are submitted pages crawled in the first days.** A new site's pages often sit here for a while. Google's guidance for a new site is to wait "a week or so"; the posts were also rewritten past 2,000 words on 2026-11-28 and the explainers added on 2026-11-30, so Google may have crawled older or thinner versions. Check: switch to **All submitted pages**; if the thirteen are there, wait two weeks and compare. Request indexing in URL Inspection for the home page and two posts if nothing moves.
3. **They are variants, not pages.** A result (`/check?url=...`), a site run, a tag filter or the printable report crawled before its `noindex` was read lands here rather than under "excluded by noindex" if Google decided before rendering. Check: the examples have a query string or are `/check`, `/check/report`, `/site?`, `/design`. Expected; the cleanup stops feeding them.
4. **A page of ours that Google does not find worth indexing.** Check with the site's own checker (`npm run self-check -- https://www.geo-observatory.com`): a blocker or a score far from 100 on a content page is the thing to fix. Explainers and utility pages (about, glossary, benchmark, site check) are short on purpose and may sit here longer; that is a known trade-off, not a defect.

What to record: the export of this row with the date, in the owner's notes, and the same export a month later. A row that only shrinks needs no action.

## Incident: the wrong production host

What was wrong. For a few days after launch, the production value of the `NEXT_PUBLIC_SITE_URL` variable on Vercel was `https://www.geo-observability.com`, a typo for geo-observatory. The owner found it in an audit on 2026-11-28 and corrected the variable on 2026-11-30. The name was never in the code; it was only in the environment. The site built and served fine on `www.geo-observatory.com`, but every page's canonical, `og:url` and `og:image`, every `<loc>` in the sitemap and the `Sitemap:` line in robots.txt named the typo host, which does not resolve and which this project does not own. To Google, every page it crawled said "the real copy of me lives on another host", and the sitemap it was given listed URLs on a host it could not fetch.

What it explains in the report. "Alternate page with proper canonical tag" rows from that period are pages of ours that declared the typo host as canonical; "Crawled - currently not indexed" rows can be pages Google crawled while they pointed elsewhere and has not re-evaluated since. The export of the 13 says whether that is the case: look at the last crawl date of each URL against 2026-11-30. There is nothing to redirect: the typo host is not ours, so no request ever reached it, and no URL on it needs to keep answering.

What changed. The variable was corrected, and three guards now exist:

1. `site/lib/productionHosts.json` lists the hosts a production build may name. A production build (Vercel's `VERCEL_ENV` is `production`) fails at startup if `NEXT_PUBLIC_SITE_URL` names any other host, and the error says which variable to fix and where. Previews keep their own host; local builds run without the variable. Tested in `site/tests/origin.test.ts`.
2. `npm run check:origin` fetches the home page, one post, the sitemap and robots.txt from a running site and fails if the canonical, `og:url`, `og:image`, any sitemap `<loc>` or the robots.txt `Sitemap:` line names a host outside the list. It runs in CI against the built site after every push.
3. `.github/workflows/post-deploy.yml` runs that check and the published-URL check against `https://www.geo-observatory.com` after every production deploy (Vercel reports deploys to GitHub as `deployment_status` events with the environment "Production"), and can be started by hand from the Actions tab.

How it works now. A wrong host cannot reach production: the build refuses it, and if it ever did, the post-deploy job fails within minutes of the deploy. After the fix, ask Google to recrawl the home page and the posts index with URL Inspection, and expect the rows above to shrink over the following weeks; validation of the "alternate page" reason, once requested, takes up to about two weeks per Google.

## Reasons that must never appear for this site

| Reason | Why it would be our fault | Guard |
| --- | --- | --- |
| Not found (404) | A URL that existed stopped answering. Google: "URLs that are already indexed and return a 4xx status code are removed from the index." | `site/lib/legacyUrls.ts` lists every URL ever published; a unit test checks it against the routes and redirects; `npm run check:urls` fetches each one against the built site in CI. |
| Server error (5xx) | Google: "5xx and 429 server errors prompt Google's crawlers to temporarily slow down with crawling. For Google Search, already indexed URLs are preserved in the index, but eventually dropped." | The API answers 4xx for an unreachable target and for a fault of ours; Open Graph images build only known slugs and fall back to a title-only image (ADR 0026). |
| Blocked by robots.txt (a page) | Google: "robots.txt is not the correct mechanism to avoid being indexed. To avoid being indexed, remove the robots.txt block and use 'noindex'." A results page disallowed in robots.txt could be indexed from link text with its noindex never read. | robots.txt disallows only `/api/`; a test fails if any noindex page is added to it. |
| Duplicate without user-selected canonical | A page with no canonical, or two pages with the same content and no canonical between them. | Every page sets a self-referencing canonical through one helper; a test walks every page file. |
| Soft 404 | A 200 page with an error message or no content. Google: "If the content suggests an error for Google Search, an empty page or an error message, Search Console will show a soft 404 error." | The 404 page answers status 404 (no-JS check); the results page without a URL shows the form, not an error. |
| Any row whose URL is on another host | The site named a host that is not its own (the incident below). | The production build fails on a host outside `site/lib/productionHosts.json`; `npm run check:origin` in CI and after every production deploy. |

"Excluded by 'noindex' tag" is the expected home of every results URL Google learns about; a sitemap URL there would be a mistake.

## Monthly routine

1. Open the Page indexing report, set the view to **All submitted pages**. Every one of the 22 (or the current sitemap count) should be indexed. Note the count and the date.
2. Switch back to **All known pages**. Read the "Why pages aren't indexed" table. For each reason, compare with the table above: expected rows need no action; any reason from "must never appear" is a defect, export it and fix it the same week.
3. Export "Crawled - currently not indexed" (below) and compare with last month's file. Shrinking: fine. Growing with submitted pages in it: run the self-check on those pages.
4. After a deploy that renames or removes a route: add the old path to `site/lib/legacyUrls.ts`, run `npm run check:urls` against production, and, if Search Console shows the old URL under "page with redirect", that is the correct state.
5. After fixing a reason, open its details page and click **Validate fix** once. Google: "Validation typically takes up to about two weeks, but in some cases can take much longer." Do not click it again until it finishes.

Search Console shows the status Google saw at its last crawl. A fix on the site shows up in the report only after a recrawl, so a change made today is read against next month's export, not today's.

## How to export the example URLs

Google: "Many reports provide an export button to export the report data. Both chart and table data are exported. Values shown as either ~ or - in the report (not available/not a number) will be zeros in the downloaded data."

1. In the Page indexing report, click the reason's row in "Why pages aren't indexed". The details page lists up to 1,000 example URLs.
2. Click **Export** at the top right and choose a sheet or a CSV. The file has the URLs and the last crawl date per URL.
3. Save it outside the repository with the date in the name (the owner's notes). URLs of other people's pages appear in results URLs; they are not published anywhere.
4. For one URL, the inspect icon next to it opens URL Inspection with the crawl date, the canonical Google chose and whether the page was fetched or rendered.

The date and the counts, never the URLs, go into this file's report table when the month's reading changes what the site does.
