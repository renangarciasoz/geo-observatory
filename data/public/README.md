# data/public

Aggregated outputs for the public site. Only summaries go here: counts, medians, rates, differences, correlations and model coefficients, each with its n. Never row-level data, URLs, page text or individual domains (domain types are fine). Every group with fewer than 30 rows is suppressed and listed under `suppressed`.

Two producers:

- `analysis/class_project.R`, step 9 (the class project): the six files in the first table.
- `site/scripts/research/build.ts` (`cd site && npm run build:research`): the files in the second table. It reads `data/processed/geo_features.csv` read-only, runs every aggregate with percentile bootstrap 95% CIs (1,000 resamples, seed 20261128), and copies the output into `site/public/data`. Tests: `site/tests/research.test.ts` on `site/tests/fixtures/research_small.csv`, a synthetic 920-row fixture.

Also here: `benchmarks.json` from `scripts/build_benchmarks.ts` (see its header) and the dataset notes in `docs/DATA_NOTES.md`.

Conventions in the research files:

- `meta`: source, rows, seed, bootstrap reps, minimum group size, date, script.
- An estimate is `{ value, lo, hi }`: the point estimate and its 95% CI. `lo` and `hi` are `null` when the CI is not defined (a share of the whole, or n under 2).
- Percentages are in points (0 to 100). "Influence percentile" is the within-platform percentile of the influence score (ADR 0001), in points.
- "Top source" means `is_top_source`: the page with the highest influence score among the sources of one answer.
- "With content" means `has_content`: the page was fetched, had text, and was not a video page (ADR 0003). Page-level statistics use these rows only.
- The influence score's own components are never used as features (ADR 0002).

## From the R analysis

| File | Shape | Method |
| --- | --- | --- |
| `platform_summary.json` | 3 rows: platform, answers, citations, sources_per_answer, median_influence | counts and the median raw influence score per platform |
| `dr_correlation.json` | 3 rows: platform, cor_dr_influence | Pearson correlation of Domain Rating with the influence percentile, pages with content |
| `length_curve.json` | 18 rows: platform x length band, median_pct, pages | median influence percentile per band, pages with content |
| `format_effects.json` | 5 rows: term, estimate, std.error, statistic, p.value, conf.low, conf.high | the five format coefficients of the linear model, in percentile points |
| `industry_format_lift.json` | 30 rows: category x format, FALSE, TRUE, lift | median raw influence score with and without the format, ratio; platforms pooled |
| `page_types.json` | 3 rows: cluster, influence, words, dr, headings | k-means (k = 3) profiles: mean influence percentile, median words, Domain Rating and headings per 1k |

## From the research script

### `question_types.json`

`groups[]`: `question_type`, `platform` (`all` or one of three), `citations`, `answers`, `sources_per_answer`, `median_influence_pct` (estimate), `top_source_rate` (estimate, pages with content), `top_vs_rest`: `n_top`, `n_rest`, and for `words`, `headings_per_1k`, `n_formats`, `title_question_match` the difference in medians between top sources and the other cited pages (estimate, null when either side is under 30).

Method: group every citation by the dataset's question type (what_is, why, how_to, comparison, list, which, opinion, other) and platform. Sources per answer is citations divided by distinct answers. The top-vs-rest differences bootstrap each side independently.

### `domain_types.json`

`groups[]`: `domain_type`, `platform`, `citations`, `share_of_citations` (percent of that platform's citations, no CI), `top_source_rate` (estimate, pages with content, null when under 30), `median_influence_pct` (estimate, all citations), `unreadable_share` (estimate), `n_with_content`.

Method: the dataset's domain type comes from a rule list on the hostname (encyclopedia, academic, government, nonprofit, news_media, ugc_platform, tech_corporate, academic_publishing, research, commercial; `reference/pipeline/citation_features.py`). "commercial" is the catch-all.

### `industries.json`

`groups[]`: `category` (`all` = the six labelled industries pooled, then each), `citations`, `answers`, `top_source_rate` (estimate), `median_words` (estimate, pages with content), `median_influence_pct` (estimate), `format_lift_pct`: per format, `n_with`, `n_without` and `lift` (estimate), `n_with_content`. `uncategorized`: rows without an industry, left out.

Method: lift is the median influence percentile of pages with the format divided by the median for pages without it, within the industry, platforms pooled. Note this uses the percentile, unlike `industry_format_lift.json`, which uses the raw score; the percentile lifts are smaller and comparable across platforms.

### `structure.json`

`metrics[]`: `metric` (headings_per_1k, lists, tables, words_per_paragraph, sentence_length), `column`, `within_band_spearman_weighted`, `bands[]`: `length_band`, `n`, `spearman` (estimate; 400 bootstrap resamples), `tertiles[]`: `label` (low, mid, high by the metric), `n`, `median_influence_pct` (estimate).

Method: inside each length band, Spearman's rho between the metric and the influence percentile, so page length cannot drive the result, and the median influence percentile by tertile of the metric. The weighted figure averages the band correlations by n. Headings per 1k is not defined under 100 words, so that band is suppressed for it.

### `unreadable.json`

`by_platform[]` and `by_domain_type[]`: `n`, `unreadable`, `fetch_failed`, `video`, `empty` (estimates, percent of the group's citations).

Method: a citation is unreadable when `has_content` is false. Reasons: `fetch_failed` when `fetch_ok` is false; `video` when the fetch succeeded on a youtube.com page (only the footer was captured); `empty` when the fetch succeeded, the page is not video, and no text was found. The three reasons sum to the unreadable share.

### `top_vs_rest.json`

`groups[]` per platform and `all`: `n_top`, `n_rest`, `features`: for `words`, `headings_per_1k`, `n_formats`, `title_question_match`, `info_density`, `links`, `lists`, `domain_rating`, `path_depth` the medians for top sources and for the rest and the `diff` (estimate); for each format `rate_top` and `rate_rest` (estimates); `within_answer`: `answers` compared, `top_is_longer_than_median_of_rest` and `top_has_more_formats_than_median_of_rest` (estimates, percent of answers).

Method: pages with content only. The within-answer comparison takes every answer with a top source and at least two other pages with content, and asks whether the top source has more words (or formats) than the median of the others. 50% would mean no difference.

### `model_summary.json`

`specification` (formula, rows, reference levels, note), `n`, `linear` (`r2`, `adj_r2`, `coefficients[]` with `term`, `estimate`, `se`, `lo`, `hi`, `p`), `logistic` (`base_rate`, `null_deviance`, `deviance`, `threshold`, `accuracy`, `sensitivity`, `precision`, `confusion`, `coefficients[]` with `odds_ratio`).

Method: the two models of `analysis/class_project.R` section 7, refit in TypeScript with the same predictors and rows: OLS on the influence percentile (in points) and logistic regression by IRLS on being the top source. Dummies use alphabetical reference levels, as R does. The refit reproduces the R output (n 11,602, R-squared 0.218, base rate 0.109, accuracy and sensitivity 0.627, precision 0.171). The threshold for the confusion matrix is the base rate, as in the report.

### `dataset_overview.json`

`citations`, `answers`, `questions`, `platforms`, `domains` (a count only), `domain_types`, `industries`, `with_content`, `with_content_share`, `top_sources`, `median_words_with_content`, `length_bands`.

Method: counts over the cleaned table, for the home page.
