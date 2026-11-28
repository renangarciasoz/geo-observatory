# 0023. A readiness score, 0 to 100, built only from measured effects

## Status

Accepted, 2026-11-28. Amends the "The score is a checklist" section of ADR 0012.

## Context

ADR 0012 ruled out a single number: the dataset only has cited pages, the model explains about a fifth of the variation, and a weighted score invites invented weights. The owner asked three times for a 0 to 100 score per page and per site, on top of the checklist, after seeing the site run and the page results. The concern was stated; the owner reaffirmed. This ADR records how the number is built so that it keeps the rule that every point traces to a measured fact and never reads as a prediction.

## Decision

`site/lib/score.ts` computes a readiness score for a page:

- Weights are the measured effects, in influence percentile points, and nothing else. Page length weighs the rise of the pooled length curve from the shortest band to the longest (`length_curve.json`, averaged over the three platforms as in `effects.ts`). A definition and a comparison weigh their linear-model coefficients from `format_effects.json`. Formats with a negative or non-significant effect (numbers, how-to, Q&A) weigh nothing. Metrics without an exported effect (headings, links, tables, images, title match) are not in the score.
- Credit: length in proportion to where the page's band sits on the curve, from 0 at the shortest band to 1 at the longest; a format 1 when present, 0 when not.
- Score = 100 × Σ(weight × credit) / Σ weight, rounded. Length is most of the score because length is most of the measured effect; the composition is shown next to every score with the file each weight comes from.
- A hard blocker (ADR 0014, severity "blocker") sets the score to 0 and says so; the data-backed parts are still shown so the owner sees what the page would score once readable. Warnings do not change the number.
- The site score is the mean of its pages' scores, with a page that could not be fetched counting as 0. The site overview shows the number, the distribution of pages by score, the status of every page, the site's medians against the top sources of its most common length band, and the issues by pages affected.
- Wording everywhere: "how much of what the top sources measurably do, this page does", "not a chance of being cited". The checklist line stays as it was.

## Consequences

- The number is explainable in one sentence and reproducible from two public JSON files; a reader who disagrees with a weight can see where it comes from.
- It is coarse: three parts, one of them a six-step band. Two pages with the same band and formats score the same. That is the honest resolution of the measured effects.
- When the structure and title-match coefficients are exported from the model (backlog), they join the score with their coefficients as weights, under the same rule.
- Tests: `tests/score.test.ts` (weights equal the effects, gating, no-weight formats, no prediction wording), `tests/siteStore.test.ts` (site score, buckets, ranges).
