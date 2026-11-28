# 0013. Re-check history is kept in the browser only

## Status

Accepted

## Context

After changing a page, people want to see whether the numbers moved. That needs the previous check. ADR 0005 forbids storing submitted pages or anything about them server side, and the checker has no accounts or database.

## Decision

- After each URL check the results page saves a snapshot in `localStorage`: the URL, a timestamp, the metric values and the five format flags. No page content, no title, no text. At most 20 snapshots per URL. Every storage call is wrapped in try/catch, and a blocked or full storage only disables history.
- Only checks the visitor started count: a composer submit or the Re-check button sets a one-shot mark in `sessionStorage` (`site/lib/pending.ts`) that the results page consumes. A reload, back navigation or shared link re-fetches the page but reuses the last snapshot instead of adding one, and says so. The first load of a URL with no history is always recorded. (Before 2026-11-28 every load was recorded, so a reload inflated the count.)
- A "Re-check" button reruns the check for the same URL with `cache: "no-store"` on the browser side and `Cache-Control: no-cache` on the server's outbound request. The page tells the user that a CDN may still serve an old copy for a few minutes.
- The results page shows a before and after view against the previous snapshot: old value, new value, delta, and whether the metric moved into or out of the top-source range. Each action from the previous check gets a status: fixed, improved but not yet in range, or no change. Blockers are compared too: the snapshot keeps the ids of the rules that fired, so the page can say which blockers were fixed and which are new. With three or more checks, small sparklines show word count, formats found and blockers found.
- "Download PDF" hands the result to `/check/report` through `sessionStorage` for one page load. The report page has a print stylesheet and calls the browser's print dialog, so the PDF is made on the visitor's machine and nothing is generated or stored on the server.
- The view carries the sentence: this shows that the page's features changed toward what top sources look like; it does not show the page will be cited more.
- A "Clear history" button removes the entries for that URL. Drafts (pasted text) are not saved at all.
- Draft checks go through `sessionStorage` for one page load, so the pasted text never appears in a URL, and the server measures it in memory like a fetched page.

## Consequences

- History is per browser and per device. Clearing site data removes it. That is the intended trade-off.
- Nothing about a checked page is ever written on the server. The rate limiter keeps only client addresses and timestamps in memory.
- Shareable result links still need a different design (backlog), since the server cannot look anything up.
