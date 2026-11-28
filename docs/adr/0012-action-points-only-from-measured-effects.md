# 0012. Action points only from measured effects, and a checklist instead of a score

## Status

Accepted. The "score is a checklist" section is amended by [ADR 0023](0023-readiness-score.md) (2026-11-28): a readiness score built only from the measured effects now sits next to the checklist.

## Context

The first version of the checker showed rule-of-thumb suggestions: add headings, make the title match, and so on. Some of those rested on numbers that exist only in the R comments, not in the published data, and some mixed what the dataset measured with what GEO folklore recommends. A reader could not tell which was which, and a tool that says "add numbers" when the model found a negative effect for numbers is giving advice the data contradicts.

## Decision

A change is shown as an action only when both hold:

1. The page is outside the top-source range for that metric. For a count (word count) that means below the 25th or above the 75th percentile of top sources in the page's length band and industry. For a binary feature (a content format) it means the page lacks it, with the share of top sources that have it shown as the target.
2. The metric has a measured effect in `data/public` or `benchmarks.json`. Today that is page length, from `length_curve.json`, and the five content formats, from `format_effects.json` (linear model coefficients in percentile points with 95% confidence intervals).

The length check looks one band up. The curve measures the step in median influence percentile from one length band to the next (averaged over the three platforms, with the page counts behind it), so the page fails the check when it sits below the middle half of top sources in the next band and that step is positive. Steps under one percentile point count as flat; that is the reporting resolution of the curve, not a tuned weight, and it is what makes the 2k-5k to 5k+ step read as "no gain", matching the length finding. So pages under 2,000 words can get a length action and longer pages don't.

A first version compared the page with the top sources of its own band. Since the band is defined by the page's own word count, that check could almost never fail, and a 40-word page was told its length was "in range". Fixed on 2026-11-28; the unit test for very short pages now guards against it.

Each action card shows what to change in plain words, the effect size with its interval, the number of pages behind it, a link to the finding page, and the current value with the target range. Priority is the effect size, and the list is sorted by it. There is no combined score.

Formats with a negative effect (numbers, how-to) or a non-significant one (Q&A) are never recommended, and the page says why. Metrics without an exported effect (headings per 1,000 words, tables, images, links, paragraphs, words per paragraph, title match) appear in a neutral comparison block with range bars and no good or bad colouring, and the block says they have no measured effect.

Things the dataset did not measure at all (structured data, updated dates, author information, page speed, JavaScript rendering) live in a separate block under the actions, with a dashed border and the label "Not proven by this data". They are listed in one file, `site/lib/unproven.ts`. Where a presence check is cheap and safe, the block shows detected yes or no, with no target and no priority.

The rules live in `site/lib/actions.ts` and `site/lib/effects.ts`, with unit tests for: in range means no action, no measured effect means never an action, negative or non-significant effects are never recommended, and sorting by effect.

### The score is a checklist

The results page shows one line: `Blockers: 1 of 7 found · Data-backed checks: 4 of 6 passing` (`site/lib/checklist.ts`). Two counts, nothing else. There is no 0 to 100 number, no letter grade, no weights, and nothing that reads like a chance of being cited. The dataset only has cited pages and the model explains about a fifth of the variance, so a single number would be an invention.

- Blockers are the seven technical rules in ADR 0014, each found or not.
- Data-backed checks are the six metrics with a measured effect: page length and the five formats. A check fails when it produced an action. Formats with a negative or non-significant effect cannot produce an action, so they count as passing and are labelled "no action needed", with the reason.

Added on 2026-11-28 with the blockers block.

## Consequences

- Most pages get one to three actions, sometimes none. That is the honest number given what the data measured.
- The structure effect (headings per 1,000 words) and the title-match effect are not actions until their coefficients are exported from the R model. That is a backlog item.
- The unproven block will attract requests to "just add a score". The answer is in its label.
