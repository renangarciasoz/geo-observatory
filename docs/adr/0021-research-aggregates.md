# 0021. Research aggregates with bootstrap CIs and a minimum group size

## Status

Accepted

## Context

The class project exported six small JSON files, enough for five findings. More posts need more cuts of the data (question types, domain types, industries, structure, unreadable pages, the number one source, the models themselves), and every number in a post has to come from a file so the text cannot drift from the data. The R analysis is the student's own work and stays as it is.

## Decision

A separate, reproducible script, `site/scripts/research/build.ts`, with its own statistics module and tests:

- Lives under `site/scripts/research/` so it shares the site's test runner and Node version; no dependencies, run with `node` (type stripping).
- Reads `data/processed/geo_features.csv` read-only and never touches `analysis/`.
- Writes to `data/public` only aggregates: counts, medians, rates, differences, correlations, coefficients, each with its n. No rows, URLs, text or individual domains. Domain types are fine.
- Every rate, median, difference or ratio carries a percentile bootstrap 95% CI (1,000 resamples, seed 20261128), so a reader can see when a difference is not distinguishable from zero. Null results are kept and labelled.
- Groups with fewer than 30 rows are not published; they are listed under `suppressed` with their n.
- Influence is compared as the within-platform percentile (ADR 0001). The influence score's components are never features (ADR 0002).
- The report's two models are refit with the same specification (OLS and logistic regression by IRLS) and the refit is checked against the R output; the file records the formula, the rows used and the reference levels.
- `data/public/README.md` documents every file: columns, n, method. `docs/DATA_NOTES.md` carries the notable results.
- `site/tests/research.test.ts` runs the statistics and every aggregate on a synthetic 920-row fixture, checks determinism, suppression, CI coverage, the leakage rule, and that no domain or URL appears in any output.

## Consequences

- Posts can import numbers from these files and show CIs; nothing has to be typed by hand.
- A refresh of the dataset means re-running the R cleaning, then `npm run build:research`; the method stays fixed.
- The bootstrap takes about 50 seconds on the full table. Spearman CIs use 400 resamples to keep that bearable.
- The percentile-based industry lifts are smaller than the raw-score lifts in `industry_format_lift.json`; posts should use the percentile version and say so.
