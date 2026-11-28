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
library(tidyverse)
library(skimr)
library(naniar)
library(visdat)
library(janitor)
library(corrplot)

# -----------------------------------------------------------------------------
# 2. Data acquisition and audit
# -----------------------------------------------------------------------------
geo <- read_csv("data/raw/features_all_platforms_72.csv")
dim(geo)
glimpse(geo)
skim(geo)
table(fetch_ok = geo$fetch_ok, zero_words = geo$cit_word_count == 0)
# - 5,594 pages failed to download and have 0 in every page metric. Those zeros are really missing.
# - Another 635 downloaded but came back empty (probably JS-rendered or blocked pages).
# - So 6,229 rows (26%) have no usable page content. Keep them for platform/domain questions,
#   set the page metrics to NA in cleaning.
gg_miss_var(geo)
set.seed(123)
vis_miss(geo[sample(nrow(geo), 2000), ])
summary(geo$cit_list_density)
summary(geo$cit_avg_sentence_length)
sum(geo$cit_list_density > 5)
# - Explicit NAs look small (2.2%), mostly error_class, category, cit_title and cit_language.
# - But the real gap is hidden: 26% of pages have 0 in every page metric because they were never read.
# - category is missing for 28% of rows, the only explicit NA that matters for the analysis.
# - Parsing errors: cit_list_density up to 580 (87 rows above 5) and sentences up to 2,625 words.

# -----------------------------------------------------------------------------
# 3. Data cleaning and transformation
# -----------------------------------------------------------------------------
geo$has_content <- geo$fetch_ok & geo$cit_word_count > 0
table(geo$has_content, useNA = "ifany")

geo <- geo %>%
  mutate(across(starts_with("cit_") & where(is.numeric),
                ~ ifelse(has_content, .x, NA)))
geo <- geo %>%
  mutate(across(starts_with("cit_") & where(is.logical),
                ~ ifelse(has_content, .x, NA)))
# - Pages with no content (never downloaded or empty) now have NA in every cit_ metric
#   instead of fake zeros. 6,229 rows.

summary(geo$cit_word_count)
table(geo$cit_has_numbers, useNA = "ifany")

sum(geo$cit_list_density > 5, na.rm = TRUE)
sum(geo$cit_avg_sentence_length > 100, na.rm = TRUE)

geo <- geo %>%
  mutate(
    cit_list_density = ifelse(cit_list_density > 5, NA, cit_list_density),
    cit_avg_sentence_length = ifelse(cit_avg_sentence_length > 100, NA, cit_avg_sentence_length)
  )
# - Parsing errors set to NA: list density above 5 (87 rows) and sentences over 100 words (56 rows).

geo$category <- sub("A_", "", geo$category)
geo$category[is.na(geo$category)] <- "Uncategorized"
table(geo$category, useNA = "ifany")
# - Removed the "A_" prefix from category and filled the 6,706 missing ones with "Uncategorized".

geo <- geo %>% filter(is.na(cit_language) | cit_language != "zh")
nrow(geo)
# - Dropped 408 Chinese pages (kept pages with unknown language, those are the ones never read).

geo <- geo %>%
  mutate(across(c(platform, category, question_type, domain_type), as.factor))
levels(geo$platform)
# - Converted platform, category, question_type and domain_type to factors.

seo <- bind_rows(
  read_csv("data/raw/chatgpt_results_with_prompt.csv", col_types = cols(.default = "c")),
  read_csv("data/raw/Google_results_with_prompt.csv", col_types = cols(.default = "c")),
  read_csv("data/raw/perplexity_results_with_prompt.csv", col_types = cols(.default = "c"))
)
names(seo)
# - The 3 SEO files don't agree on column types (Domain Rank is text in one, number in another),
#   so I read everything as text first and convert only domain_rating to numeric.

seo <- seo[, c(4, 17)]
names(seo) <- c("domain", "domain_rating")

seo$domain_rating <- as.numeric(seo$domain_rating)

seo <- seo %>%
  filter(!is.na(domain_rating)) %>%
  distinct(domain, .keep_all = TRUE)
nrow(seo)

geo <- geo %>% left_join(seo, by = "domain")
mean(!is.na(geo$domain_rating))
summary(geo$domain_rating)

geo$domain_rating <- geo$domain_rating / 10
# - Joined Domain Rating from the SEO files by domain: 5,592 domains, 91.8% of rows matched.
#   The other 1,916 rows stay NA (domains the SEO tool couldn't rate).
# - DR came on a 0-1000 scale, divided by 10 to match the usual 0-100 DR scale.

geo <- geo %>% select(-c(display_name, url, cit_title, status_code, error_class))
dim(geo)

write_csv(geo, "data/processed/geo_clean.csv")
gg_miss_var(geo)

# - Dropped columns not used in the analysis (display_name, url, cit_title, status_code, error_class).
# - Clean table: 23,337 rows x 69 columns, saved to data/processed/geo_clean.csv.
# - After cleaning, the hidden missingness is visible: ~6,200 NAs in every cit_ metric
#   and ~1,900 in domain_rating. category has none now.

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
