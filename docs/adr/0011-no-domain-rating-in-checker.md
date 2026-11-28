# 0011. Domain Rating is not measured in the checker

## Status

Accepted

## Context

Domain Rating is the first thing SEO people expect from a page checker. The dataset's values come from DataForSEO and Ahrefs, which have no free API, and calling a paid API per check would add cost, a secret, a dependency and latency to every request. The analysis also found that Domain Rating is slightly negatively correlated with influence on all three platforms (-0.10 to -0.17 within platform), stays slightly negative with page features held fixed, and has no effect on being the number one source (odds ratio 1.00).

## Decision

The checker does not look up, estimate or display Domain Rating or backlinks. The results page says so under "What we can't measure" and links to the SEO finding. The page type match uses length and structure only; the original clustering also used Domain Rating, and the site says that too.

## Consequences

- No paid APIs, no secrets, the checker stays free to run.
- People who want their DR can get it from the tools they already use; the site tells them it won't change the answer much.
- If a free, terms-compatible authority metric appears, this decision can be revisited, with the caveat that the data says it isn't a lever.
