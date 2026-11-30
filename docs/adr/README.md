# Architecture decision records

One file per decision. Format: Title, Status, Context, Decision, Consequences. New records get the next number and a one-line entry here.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-compare-influence-within-platform.md) | Compare influence within platform, not raw | Accepted |
| [0002](0002-exclude-influence-components.md) | Exclude influence score components from predictors | Accepted |
| [0003](0003-page-metrics-missing-not-zero.md) | Page metrics are missing, not zero, when the page wasn't read | Accepted |
| [0004](0004-domain-rating-join-and-scale.md) | Domain Rating joined by domain and rescaled to 0 to 100 | Accepted |
| [0005](0005-aggregates-only-no-stored-pages.md) | Publish only aggregated data; the checker never stores submitted pages | Accepted |
| [0006](0006-monorepo.md) | Monorepo: R for analysis, Next.js for the site, Python collector later | Accepted |
| [0007](0007-nextjs-on-vercel.md) | Next.js on Vercel: static findings pages plus one server route | Accepted |
| [0008](0008-quarto-for-reports.md) | Quarto for reports | Accepted |
| [0009](0009-checker-same-feature-logic.md) | Checker computes features with the same logic as the dataset | Accepted |
| [0010](0010-checker-security.md) | Checker security: SSRF protection, timeouts, size limits, rate limiting | Accepted |
| [0011](0011-no-domain-rating-in-checker.md) | Domain Rating is not measured in the checker | Accepted |
| [0012](0012-action-points-only-from-measured-effects.md) | Action points only from measured effects, and a checklist instead of a score | Accepted |
| [0013](0013-recheck-history-client-only.md) | Re-check history is kept in the browser only | Accepted |
| [0014](0014-technical-blockers-and-crawler-list.md) | Technical blockers and crawler list maintenance | Accepted |
| [0015](0015-site-mode-limits.md) | Site mode: discover on the server, crawl and keep the run in the browser | Accepted, revised 2026-11-28 |
| [0022](0022-seo-geo-foundation.md) | SEO and GEO foundation: tagged changes, no tricks | Accepted |
| [0023](0023-readiness-score.md) | A readiness score, 0 to 100, built only from measured effects | Superseded by 0027 |
| [0024](0024-people-and-agent-accessibility.md) | Accessibility for people and for agents: two sections, outside the GEO score | Accepted |
| [0025](0025-rendering-for-accessibility-checks.md) | Rendering for accessibility checks: static on the server, a browser where it is free, measure before Vercel | Accepted, server browser open |
| [0026](0026-search-console-cleanup.md) | Search Console cleanup: filters out of URLs, crawlable noindex results, every old URL answers | Accepted, amends 0022 |
| [0027](0027-one-readiness-score.md) | One readiness score: four categories, every audit badged and weighted | Accepted, supersedes 0023, amends 0024 |
| [0028](0028-hosted-rendered-checks.md) | Rendered checks hosted by the site: a slim-Chromium function or a small browser service | Proposed, waiting for the owner's decision |
| 0016 to 0018 | Reserved for the shared core, local MCP and remote MCP | Planned |
| [0019](0019-layout-grid-and-card-system.md) | Layout grid and card system | Accepted |
| [0020](0020-mdx-posts-with-imported-numbers.md) | MDX posts with every number imported from data | Accepted |
| [0021](0021-research-aggregates.md) | Research aggregates with bootstrap CIs and a minimum group size | Accepted |
