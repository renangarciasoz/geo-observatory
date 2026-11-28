# 0005. Publish only aggregated data; the checker never stores submitted pages

## Status

Accepted

## Context

The source dataset is CC BY 4.0, but it contains the URLs of 17,599 real pages, their titles and text-derived metrics, and the question each was cited for. Republishing rows would copy someone else's dataset with our name on it, and the SEO columns come from third-party APIs with their own terms. On the checker side, people will paste pages they haven't published yet, client pages, and internal drafts.

## Decision

- `data/public` and `site/public/data` contain aggregates only: medians, quartiles, rates, correlations, model coefficients and cluster profiles. No rows, no URLs, no page text, no questions. Benchmark groups have a minimum size of 30.
- The checker fetches the submitted page into memory, measures it, returns metrics and drops it. No page content, text, title or URL is written to a log, a database or a cache. The results URL carries only what the user typed.
- Future snapshots from the collector follow the same rule: metrics and domain-level counts, with a data dictionary.

## Consequences

- Anyone can rebuild the site from the repo without the raw data; `data/raw` and `data/processed` stay out of git.
- Shareable result links have to re-run the check, since nothing is stored (backlog item).
- Some analyses can't be reproduced from the public files alone; the R code and the source dataset are needed for that.
