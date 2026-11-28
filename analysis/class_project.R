# =============================================================================
# geo-observatory: class project (UCLA Data Visualization)
# Exploratory data analysis of how AI search engines use their cited sources.
#
# Data: GEO Citation Lab, 01-experiments (see docs/DATA_SOURCES.md).
# Known data issues and cleaning hints: docs/DATA_NOTES.md.
# Research questions: README.md.
#
# All analysis code in this file is written by the student.
# =============================================================================


# -----------------------------------------------------------------------------
# 1. Setup and packages
# -----------------------------------------------------------------------------
# TODO: load packages (see analysis/packages.R for the install list).
# TODO: set a default ggplot theme and a colour scale used across all plots.
# TODO: define paths: data/raw, data/processed, data/public, analysis/reports.
# TODO: set a seed if anything random is used (sampling, jitter).


# -----------------------------------------------------------------------------
# 2. Data acquisition and audit
# -----------------------------------------------------------------------------
# TODO: read the four CSVs from data/raw (all are UTF-8 with a BOM; the
#       features file and two SEO files use CRLF line endings).
# TODO: check dimensions against docs/DATA_NOTES.md
#       (features_all_platforms_72.csv should be 23,745 x 72).
# TODO: audit missingness (naniar / visdat) and column types (skimr).
# TODO: note the three SEO files have Chinese headers; map them to English
#       names using the table in docs/DATA_NOTES.md.
# TODO: audit the known issues: repeated header rows in the ChatGPT SEO file,
#       column-shifted rows in the Perplexity SEO file, fetch_ok = FALSE rows.


# -----------------------------------------------------------------------------
# 3. Data cleaning and transformation
# -----------------------------------------------------------------------------
# TODO: rename SEO columns to snake_case English.
# TODO: drop repeated header rows and column-shifted rows in the SEO files.
# TODO: set page metrics to NA where fetch_ok == FALSE (they are stored as 0).
# TODO: strip ?utm_* and other tracking parameters from url before any
#       URL or domain based grouping.
# TODO: handle "-" and blank values in backlinks, traffic, keywords.
# TODO: decide how to treat missing category (about 28% of rows) and
#       non-English pages (cit_language == "zh").
# TODO: join Final_DR (0 to 1000 scale) from the SEO files to the features
#       file. Candidate keys: domain <-> 引用域名 and question <-> prompt,
#       within platform.
# TODO: save the cleaned table to data/processed.


# -----------------------------------------------------------------------------
# 4. Univariate exploration
# -----------------------------------------------------------------------------
# TODO: distribution of influence_score overall and per platform.
# TODO: distributions of page length (cit_word_count), structure counts
#       (headings, lists, tables, images), and Final_DR.
# TODO: frequency of categorical fields: platform, category, domain_type,
#       question_type, llm_semantic_role, llm_influence_type.


# -----------------------------------------------------------------------------
# 5. Bivariate and multivariate analysis
# -----------------------------------------------------------------------------
# TODO: RQ1 influence vs Final_DR, within platform.
# TODO: RQ2 influence vs page length and structure; look for a plateau.
# TODO: RQ3 platform comparison: citations per answer, influence spread,
#       influence_rank range, domain types used.
# TODO: RQ5 patterns by category (industry).
# TODO: correlation matrix of numeric page features (corrplot).
# TODO: remember influence_score components (ref_count, first_position_ratio,
#       paragraph_coverage_ratio, tfidf_cosine, bigram_overlap,
#       trigram_overlap) are not predictors.


# -----------------------------------------------------------------------------
# 6. Feature engineering
# -----------------------------------------------------------------------------
# TODO: within-answer measures: influence relative to the answer's mean or
#       max, rank share, number of citations in the same answer.
# TODO: page length bins and structure density features
#       (headings per 1000 words, list items per 1000 words).
# TODO: content format flags from cit_has_* columns and llm_* labels.
# TODO: DR bands (for example low, mid, high) for plotting.


# -----------------------------------------------------------------------------
# 7. Descriptive modeling
# -----------------------------------------------------------------------------
# TODO: RQ4 model influence on content format, controlling for page length
#       and platform (and category where available).
# TODO: keep the model descriptive: report coefficients and effect sizes with
#       broom, not predictions.
# TODO: check the main result holds within each platform.


# -----------------------------------------------------------------------------
# 8. Visualization design and storytelling
# -----------------------------------------------------------------------------
# TODO: pick the final figures for the report (one per research question).
# TODO: consistent theme, colour scale, labels, captions, and source note.
# TODO: save figures to analysis/reports/figures for the Quarto report.


# -----------------------------------------------------------------------------
# 9. Export for the public site
# -----------------------------------------------------------------------------
# TODO: write aggregated, non-row-level summaries to data/public
#       (CSV and JSON via jsonlite), for the future site.
# TODO: include a small metadata file: source, snapshot date, row counts.
