# 0001. Compare influence within platform, not raw

## Status

Accepted

## Context

The dataset's `influence_score` is built from how much of an AI answer a cited page seems to have shaped. The three platforms cite very differently: ChatGPT uses about 7 sources per answer, Google AI Overviews about 15, Perplexity about 18. ChatGPT almost never cites a page it doesn't use, so its median score is 0.25. Perplexity lists many sources that barely appear in the answer, so its median is 0.02. A raw score of 0.1 is a weak ChatGPT source and a strong Perplexity source.

## Decision

Every comparison across platforms uses the page's percentile of `influence_score` within its platform (`influence_pct`, 0 to 1). The binary outcome "is the number one source of its answer" (`is_top_source`, `influence_rank == 1`) is used alongside it, since being first is defined within one answer and is comparable everywhere.

Raw scores are only shown when the point is the platform difference itself (finding 1).

## Consequences

- Models and charts are comparable across platforms, and "platform" becomes a control, not a finding.
- Ties at zero influence on Google and Perplexity share one percentile, which shows as a gap near zero in scatter plots.
- The checker's benchmarks are built on `is_top_source`, so "top source" means the same thing regardless of platform.
