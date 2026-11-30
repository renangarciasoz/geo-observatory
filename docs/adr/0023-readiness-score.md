# 0023. A readiness score, 0 to 100, built only from measured effects

## Status

Superseded by ADR 0027 on 2026-11-30: the score built here is now the AI answers category of a four-category overall, length credit is continuous, and the site score is the mean over every page. Originally accepted 2026-11-28, amending the "The score is a checklist" section of ADR 0012.

## Context

ADR 0012 ruled out a single number: the dataset only has cited pages, the model explains about a fifth of the variation, and a weighted score invites invented weights. The owner asked three times for a 0 to 100 score per page and per site, on top of the checklist, after seeing the site run and the page results. The concern was stated; the owner reaffirmed. This ADR records how the number is built so that it keeps the rule that every point traces to a measured fact and never reads as a prediction.

## Decision

`site/lib/score.ts` computes a readiness score for a page:

- Weights are the measured effects, in influence percentile points, and nothing else. Page length weighs the rise of the pooled length curve from the shortest band to the longest (`length_curve.json`, averaged over the three platforms as in `effects.ts`). A definition and a comparison weigh their linear-model coefficients from `format_effects.json`. Formats with a negative or non-significant effect (numbers, how-to, Q&A) weigh nothing. Metrics without an exported effect (headings, links, tables, images, title match) are not in the score.
- Credit: length in proportion to where the page's band sits on the curve, from 0 at the shortest band to 1 at the band where the curve flattens (the first band whose step to the next is under one percentile point, the same rule as the length check in ADR 0012; 2k-5k with the current data). The first version measured to the longest band, which asked for 5,000 words the data does not reward; fixed the same day. A format earns 1 when present, 0 when not.
- Score = 100 × Σ(weight × credit) / Σ weight, rounded. Length is most of the score because length is most of the measured effect; the composition is shown next to every score with the file each weight comes from.
- A hard blocker (ADR 0014, severity "blocker") sets the score to 0 and says so; the data-backed parts are still shown so the owner sees what the page would score once readable. Warnings do not change the number.
- The site score is the mean of its content pages' scores, with a page that could not be fetched counting as 0. Utility pages (privacy, terms, CCPA, contact, login, cart, search, tag and category listings, pagination, and single-segment index pages such as /blog or /posts) are left out of the site score and the data-backed checks: an AI answer does not cite a privacy policy for its substance, so asking it for a comparison is noise. The rule is a path list in `site/lib/pageKinds.ts`, not a finding from the dataset (which has no page-kind label); the page says which rule matched, and utility pages are still checked for blockers and still listed. The site overview shows the number, the distribution of content pages by score, the status of every page, the site's medians against the top sources of its most common length band, and the issues by pages affected.
- A run asks the typed question of every page, not only the first. The overview's "your question" card classifies the question with the dataset's own rules (`site/lib/questionTypes.ts`, ported from the pipeline), shows what `question_types.json` says about that type, and lists the content pages whose title shares words with it (the title match the dataset measured), best first.
- In a run, a page's identity ignores the scheme, `www.` and a trailing slash (`pageKey` in `site/lib/siteUrls.ts`), and a page that redirects to one already checked is reported once. Before this, /x and /x/ were two pages and the slashless one counted as a redirect blocker.
- Wording everywhere: "how much of what the top sources measurably do, this page does", "not a chance of being cited". The checklist line stays as it was.

## Consequences

- The number is explainable in one sentence and reproducible from two public JSON files; a reader who disagrees with a weight can see where it comes from.
- It is coarse: three parts, one of them a six-step band. Two pages with the same band and formats score the same. That is the honest resolution of the measured effects.
- When the structure and title-match coefficients are exported from the model (backlog), they join the score with their coefficients as weights, under the same rule.
- To score 100 a content page needs to sit in the band where the curve flattens (2,000 words or more with the current data), a definition and a comparison, and no blocker. A site scores 100 when every content page does. `npm run self-check -- <deployment>` runs the checker on every page of a deployed copy and prints exactly that; the deployment must be the served host (`https://www.geo-observatory.com`), since the checker follows the redirect from the bare domain and compares the canonical with the final URL.
- Tests: `tests/score.test.ts` (weights equal the effects, plateau, gating, no-weight formats, no prediction wording), `tests/siteStore.test.ts` (site score over content pages, buckets, ranges, the question card), `tests/pageKinds.test.ts` (page kinds, question types, page identity).
