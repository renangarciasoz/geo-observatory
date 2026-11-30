# 0027. One readiness score: four categories, every audit badged and weighted

## Status

Accepted, 2026-11-30. Supersedes ADR 0023. Amends ADR 0024 (points 1, 3 and 4: the People and Agents checks are now two of the four score categories, a Declare rule that finds nothing declared costs its weight, and there is a 0 to 100 for them) and ADR 0012 as ADR 0023 did.

## Context

The site had one number, the readiness score of ADR 0023, built from the three measured effects and nothing else, and two tabs of accessibility checks kept outside it on principle (ADR 0024). The owner set a new product direction on 2026-11-30 (`docs/product.md`): a public, zero-install product in the shape of web.dev and PageSpeed Insights, gauges first, and one global score that includes everything the checker looks at, with every audit carrying an evidence badge and a weight. The honesty that ADR 0024 protected by exclusion now has to come from the badge and the weight, in one public table, the way Lighthouse publishes its audit weights.

Lighthouse's own documents (checked 2026-11-30): the performance score is "a weighted average of the metric scores"; the accessibility score is "a weighted average of all accessibility audits", each pass or fail, weighted by axe user impact, with manual audits left out; scores are coloured 0 to 49 poor, 50 to 89 needs improvement, 90 to 100 good; and "a perfect score of 100 is extremely challenging to achieve and not expected".

## Decision

1. **Four categories, each 0 to 100, and an overall.** AI answers (the measured effects), Crawl & index (the seven blocker rules), People (the WCAG rules), Agents (Read, Act, Declare). The overall is the weighted average of the categories with published weights: AI answers 40, Crawl & index 25, People 20, Agents 15, each with a reason in `site/lib/weights.ts` and on the methodology page. A category with no applicable audit (AI answers on a utility page) is left out and the others are renormalised.
2. **Every audit carries an evidence badge and a weight.** Measured: the weight is the measured effect, in influence percentile points, as in ADR 0023. Standard: WCAG, ARIA or a vendor page, with an editorial weight. Not proven: no standard, nothing measured, an editorial weight smaller than any Standard weight in the same group. Each weight has a one-line reason in the same table. A test fails if a rule has no weight or no reason, or if a Not proven weight is not below the Standard ones.
3. **100 overall only when every scored audit passes, the not proven ones included.** A Declare rule that finds nothing declared is a failing audit with its small weight; before this it was "none found, never a failure". Audits a person must confirm ("needs review", "advice") are listed, not scored, as Lighthouse leaves manual audits out. Rendered rules the web checker cannot run yet are "coming soon", not scored, with their weights already public.
4. **Length is a continuous audit.** Its control points are one per length band, at the band's geometric centre in words, with the band's mean median influence percentile; a page's word count is interpolated between them in log words, with full credit from the plateau band. ADR 0023 gave the whole band's credit; two pages of 1,000 and 1,999 words now score differently.
5. **A found blocker sets Crawl & index and AI answers to 0** and the page says which rule; the audits still show what they would earn. The overall then carries only People and Agents at their weights, so a blocked page cannot score above 35.
6. **Points follow Lighthouse's shape.** Within a category an audit is worth 100 × its weight over the sum of the scored weights; a failing audit loses those points, a partially met length audit loses part. The results page shows, per category, the failing audits first, each as one line with the badge and the points, opening to the evidence, the fix and the source; passed, needs review and not applicable audits are collapsed. A "what to fix first" list ranks failing audits by overall points lost. Gauges use Lighthouse's colour bands.
7. **The site score is the mean of every checked page's overall**, a page that could not be fetched counting as 0, utility pages included with their three categories; the site overview shows the same five gauges and the page table shows the overall and the four categories per page.
8. **One label, once:** "Readiness score. Not a chance of being cited.", small, under the gauges, linked to the methodology. The AI answers score keeps its earlier wording and shape as the first category.

## Consequences

- The methodology page's "How we score" section is rewritten and renders the weights table from the code (`site/components/ScoreWeightsTable.tsx`), so the page cannot drift from the score.
- `site/lib/audits.ts` builds the audits and the overall from what `/api/check` already computes; results saved before this record carry no overall and the page recomputes it from the saved fields. Site runs keep the four category scores per page; older runs show the overall only.
- `site/lib/score.ts` stays as the AI answers category and keeps the rule that it imports nothing from the accessibility modules; the overall lives one level up.
- The explainers and `docs/accessibility.md` no longer say "no 0 to 100" or "not in the score"; they say the category's weight is editorial and, for Act and Declare, not proven. The caveat that automated checks find part of the problems stays above every People result.
- Our own pages will not score 100 until Part 3 of the plan (the explainers are short and declare little); `npm run self-check` prints the overall and the four categories per page so that work has a target.
- Tests: `tests/audits.test.ts` (the weights table is complete and reasoned, categories 0 to 100, the overall is the weighted mean, the gate, utility pages, badges, points, partial length credit, top fixes, no prediction wording), `tests/score.test.ts` (continuous length credit and control points), `tests/siteStore.test.ts` (site and category means).
