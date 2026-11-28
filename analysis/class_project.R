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
geo$has_content <- geo$fetch_ok & geo$cit_word_count > 0 & !grepl("youtube.com", geo$domain)
# - YouTube pages are videos, the scraper only got the site footer (~21 words), so they count as no content too.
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
ggplot(geo, aes(x = platform)) +
  geom_bar(fill = "steelblue") +
  labs(title = "Perplexity cites more than twice as many sources as ChatGPT", x = "AI platform", y = "Number of citations")

geo %>%
  group_by(platform) %>%
  summarise(answers = n_distinct(record_id),
            citations = n(),
            per_answer = citations / answers)

# - ChatGPT uses about 7 sources per answer, Google 15 and Perplexity 17.5.
#   Perplexity cites more than twice as many sources as ChatGPT, so each ChatGPT source carries more weight.
# - Google answered fewer questions (555), probably because AI Overviews don't show for every search.

ggplot(geo, aes(y = fct_rev(fct_infreq(domain_type)))) +
  geom_bar(fill = "steelblue") +
  labs(title = "Commercial sites make up most AI citations", x = "Number of citations", y = "Domain type")

# - Commercial sites are about 64% of all citations, far ahead of nonprofit and news.
#   Academic, government and encyclopedia sources are a small share, so the AIs aren't mostly
#   citing "authority" sources. Note that "commercial" is a broad bucket.

ggplot(geo, aes(y = fct_rev(fct_infreq(category)))) +
  geom_bar(fill = "steelblue") +
  labs(title = "Industries are balanced by design, but 27% of citations have no industry", x = "Number of citations", y = "Industry")
# - The 6 industries have about the same number of citations (~2,750-3,100), the experiment was designed that way.
# - Uncategorized is the biggest group (~27%), so industry comparisons only use about 3/4 of the data.


ggplot(geo, aes(y = fct_rev(fct_infreq(question_type)))) +
  geom_bar(fill = "steelblue") +
  labs(title = "Most questions ask what something is or why", x = "Number of citations", y = "Question type")
# - "what is" and "why" questions are the most common, how-to, list and opinion are rare.
# - "other" is the largest group (~7,500), the classifier couldn't label about a third of the questions.

ggplot(geo, aes(x = cit_word_count)) +
  geom_histogram(bins = 50, fill = "steelblue", color = "white") +
  scale_x_log10() +
  labs(title = "Most cited pages are full articles, around 500 to 3,000 words", x = "Page word count (log scale)", y = "Number of citations")
summary(geo$cit_word_count)
# - Pages are usually 500-3,000 words, log scale needed because of the long tail.
# - The first version showed a spike at exactly 21 words: ~1,000 YouTube videos where only the footer
#   was scraped. Fixed in cleaning.
# - A smaller group of short pages (10-100 words) is left, probably paywalls or thin pages.

ggplot(geo, aes(x = domain_rating)) +
  geom_histogram(bins = 40, fill = "steelblue", color = "white") +
  labs(title = "AI answers cite sites across the whole authority range", x = "Domain Rating (0-100)", y = "Number of citations")
summary(geo$domain_rating)
# - Median DR is 57.6, but a quarter of citations come from sites with DR below 41.
# - The spikes at the top are a few social and user-content platforms cited many times:
#   YouTube (993), Reddit (411), LinkedIn (211), Facebook (207), Instagram (97).
# - 1,916 rows have no DR (domains the SEO tool couldn't rate)

ggplot(geo, aes(x = cit_heading_total + 1)) +
  geom_boxplot(fill = "steelblue") +
  scale_x_log10() +
  labs(title = "More than a third of cited pages have no headings at all",
       x = "Headings per page + 1 (log scale)") +
  theme(axis.text.y = element_blank(), axis.ticks.y = element_blank())
summary(geo$cit_heading_total)
mean(geo$cit_heading_total == 0, na.rm = TRUE)
# - 36.6% of cited pages have zero headings, median is 2 and half of the pages have 0 to 10.
# - Mean (8.4) is pulled up by a few huge pages with up to 413 headings (docs, index pages).
# - So AIs cite a lot of unstructured pages. Checked against influence in section 5.

formats <- geo %>%
  summarise(across(c(cit_has_numbers, cit_has_definition, cit_has_howto,
                     cit_has_comparison, cit_has_qa_format),
                   ~ mean(.x, na.rm = TRUE)))
formats

formats_long <- formats %>%
  pivot_longer(everything(), names_to = "format", values_to = "share")
formats_long

formats_long$format <- sub("cit_has_", "", formats_long$format)
formats_long$format <- gsub("_", " ", formats_long$format)

ggplot(formats_long, aes(x = share, y = reorder(format, share))) +
  geom_col(fill = "steelblue") +
  scale_x_continuous(labels = scales::percent) +
  labs(title = "Most cited pages include numbers and definitions, few use a Q&A format", x = "Share of cited pages", y = "Content format")
# - 68% of cited pages have numbers and 51% have definitions, how-to and comparisons are about 25% each.
# - Only 4.8% use a Q&A format, even though "add an FAQ" is common GEO advice. Checked against influence in section 5.

answers <- geo %>% distinct(record_id, .keep_all = TRUE)
nrow(answers)

ggplot(answers, aes(x = total_citations)) +
  geom_histogram(binwidth = 1, fill = "steelblue", color = "white") +
  labs(title = "AI answers usually cite between 5 and 20 sources", x = "Sources cited in one answer", y = "Number of answers")
summary(answers$total_citations)
# - One row per answer (1,751 answers). Median 15 sources, mean 13.6.
# - Two groups: one around 5-12 sources and a sharp peak at 16-20, almost nothing above 20.
#   Matches the platform split (ChatGPT ~7 per answer, Google and Perplexity 15-17), checked in section 5.

# -----------------------------------------------------------------------------
# 5. Bivariate and multivariate analysis
# -----------------------------------------------------------------------------
ggplot(geo, aes(x = platform, y = influence_score)) +
  geom_boxplot(fill = "steelblue") +
  labs(title = "ChatGPT sources carry about 10x more weight than Perplexity's", x = "AI platform", y = "Influence score")

geo %>%
  group_by(platform) %>%
  summarise(median_influence = median(influence_score),
            mean_influence = mean(influence_score))
# - Median influence: ChatGPT 0.251, Google 0.032, Perplexity 0.020.
# - ChatGPT almost never cites a source it doesn't use, Perplexity has lots of zero-influence sources
#   and a long tail of a few very influential ones.
# - Confirms the bump in the influence histogram was ChatGPT. Raw influence can't be compared across
#   platforms, so it gets normalized within platform in section 6.

ggplot(answers, aes(x = platform, y = total_citations)) +
  geom_boxplot(fill = "steelblue") +
  labs(title = "Perplexity always cites about 18 sources, ChatGPT about 7", x = "AI platform", y = "Sources cited in one answer")
# - ChatGPT: median 7 sources (mostly 5-10). Google: median 15 and the most variable (up to 45).
# - Perplexity is very consistent, almost always 17-19 sources, looks like a near-fixed number.
# - Explains the two groups in the univariate histogram.

ggplot(geo, aes(x = domain_rating, y = influence_score)) +
  geom_point(alpha = 0.1, size = 0.8, color = "steelblue") +
  geom_smooth(method = "lm", color = "red") +
  facet_wrap(~ platform, scales = "free_y") +
  labs(title = "Stronger SEO doesn't mean more influence in AI answers", x = "Domain Rating (0-100)", y = "Influence score")

geo %>%
  filter(has_content) %>%
  group_by(platform) %>%
  summarise(cor_dr_influence = cor(domain_rating, influence_score, use = "complete.obs"))
# - Correlation between DR and influence is negative on all 3 platforms
#   (ChatGPT -0.14, Google -0.25, Perplexity -0.08).
# - The vertical stripes at high DR are big domains cited many times (YouTube, Reddit, social),
#   with low influence since the score is based on text overlap.
# - Using only pages with text, it's still slightly negative (-0.12, -0.13, -0.07).
#   So domain authority doesn't increase influence, if anything it lowers it a bit. Answers question 1.

geo$length_band <- cut(geo$cit_word_count,
                       breaks = c(0, 100, 500, 1000, 2000, 5000, Inf),
                       labels = c("<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"))
table(geo$length_band, useNA = "ifany")

geo %>%
  filter(has_content) %>%
  ggplot(aes(x = length_band, y = influence_score)) +
  geom_boxplot(fill = "steelblue") +
  facet_wrap(~ platform, scales = "free_y") +
  labs(title = "Longer pages carry more weight, with diminishing returns", x = "Page length (words)", y = "Influence score") +
  theme(axis.text.x = element_text(angle = 45, hjust = 1))
# - Influence goes up with page length on all 3 platforms. Pages under 100 words are barely used.
# - Gains get smaller after ~2,000 words. ChatGPT peaks at 2k-5k and drops a little at 5k+,
#   Google and Perplexity keep rising slowly.
# - Caveat: influence is based on text overlap, so longer pages have more text to match.
#   Part of this effect may come from how the score is built.

fmt_long <- geo %>%
  filter(has_content) %>%
  select(platform, category, influence_score, cit_has_numbers, cit_has_definition,
         cit_has_howto, cit_has_comparison, cit_has_qa_format) %>%
  pivot_longer(starts_with("cit_has_"), names_to = "format", values_to = "has_format")
fmt_long$format <- gsub("_", " ", sub("cit_has_", "", fmt_long$format))

fmt_summary <- fmt_long %>%
  group_by(platform, format, has_format) %>%
  summarise(median_influence = median(influence_score), .groups = "drop")
fmt_summary

ggplot(fmt_summary, aes(x = format, y = median_influence, fill = has_format)) +
  geom_col(position = "dodge") +
  facet_wrap(~ platform, scales = "free_y") +
  labs(title = "Definitions, numbers and comparisons boost influence, an FAQ barely does", x = "Content format", y = "Median influence", fill = "Page has it") +
  theme(axis.text.x = element_text(angle = 45, hjust = 1))
# - Pages with each format have higher median influence on all 3 platforms.
# - Biggest gains on Google and Perplexity: definitions ~3x, numbers ~2.6x, comparisons ~2.3x on Perplexity.
#   ChatGPT gains are small (3-20%), it already uses most of what it cites.
# - Q&A/FAQ format barely helps (no difference on Perplexity).
# - Pages with these formats are probably longer too, the model in section 7 separates the two.

geo %>%
  filter(has_content) %>%
  group_by(cit_has_definition) %>%
  summarise(median_words = median(cit_word_count))
# - Pages with a definition are much longer (median 1,548 words vs 190), so length and format
#   are mixed up here. The model in section 7 checks if formats still matter at the same length.

lift <- fmt_long %>%
  filter(category != "Uncategorized") %>%
  group_by(category, format, has_format) %>%
  summarise(median_influence = median(influence_score), .groups = "drop") %>%
  pivot_wider(names_from = has_format, values_from = median_influence) %>%
  mutate(lift = `TRUE` / `FALSE`)
lift

ggplot(lift, aes(x = format, y = category, fill = lift)) +
  geom_tile(color = "white") +
  geom_text(aes(label = round(lift, 1))) +
  scale_fill_gradient(low = "white", high = "steelblue") +
  labs(title = "What works depends on the industry: data and definitions matter most in news and finance", x = "Content format", y = "Industry", fill = "Lift")
# - Lift = median influence with the format / without it.
# - News has the biggest gains: numbers 5.7x, definitions 4.8x. Finance is next, about 2-2.6x for most formats.
# - Commerce, local, technology and healthcare gain less (1.1-1.8x).
# - Q&A format never helps much (max 1.2x) and is below 1 in news, technology and commerce.
# - Same caveat as before: longer pages tend to have these formats, and platforms are pooled here.

ggplot(geo, aes(x = platform, fill = fct_lump_n(domain_type, 7))) +
  geom_bar(position = "fill") +
  scale_y_continuous(labels = scales::percent) +
  labs(title = "All three AIs lean on commercial sites, ChatGPT stands out with encyclopedias", x = "AI platform", y = "Share of citations", fill = "Domain type")

round(prop.table(table(geo$platform, geo$domain_type), margin = 1) * 100, 1)
# - Commercial sites are 63-65% of citations on every platform, the overall mix is similar.
# - ChatGPT cites encyclopedias (likely Wikipedia) far more: 8.5% vs about 1% on the others.
# - Perplexity cites more academic sources (6.4% vs 2.5% on ChatGPT), Google more government (5.6%)
#   and user-content platforms like Reddit (2.9%).

cor_vars <- geo %>%
  filter(has_content) %>%
  select(influence_score, domain_rating, cit_word_count, cit_heading_total,
         cit_paragraph_count, cit_list_count, cit_table_count, cit_image_count,
         cit_link_count, title_question_match, cit_info_density, path_depth)

cor_matrix <- cor(cor_vars, use = "pairwise.complete.obs")

corrplot(cor_matrix, method = "color", type = "upper",
         addCoef.col = "black", number.cex = 0.6, tl.col = "black", tl.cex = 0.7,
         title = "Page size matters a little, domain authority doesn't", mar = c(0, 0, 2, 0))
# - Excludes the columns used to build influence_score.
# - All correlations with influence are weak. The biggest are size related: word count 0.19,
#   headings 0.16, links 0.14. Domain Rating is ~0 here (pooled platforms hide the within-platform negative link).
# - Word count is strongly tied to headings (0.68), links (0.60) and paragraphs (0.48),
#   so the model should use one size measure, not all of them.
# - High-DR sites have fewer headings and titles that match the question less.

# -----------------------------------------------------------------------------
# 6. Feature engineering
# -----------------------------------------------------------------------------
geo <- geo %>%
  group_by(platform) %>%
  mutate(influence_pct = percent_rank(influence_score)) %>%
  ungroup()

geo %>%
  group_by(platform) %>%
  summarise(median_raw = median(influence_score), median_pct = median(influence_pct))
# - influence_pct: influence as a percentile within each platform (0 = lowest, 1 = highest).
#   Raw medians are very different (ChatGPT 0.251 vs Perplexity 0.02), percentile medians are all 0.5,
#   so pages can now be compared across platforms. Ties at 0 influence share the same percentile.

geo <- geo %>%
  mutate(
    is_top_source   = influence_rank == 1,
    log_words       = log10(cit_word_count),
    headings_per_1k = ifelse(cit_word_count >= 100, cit_heading_total / cit_word_count * 1000, NA),
    n_formats       = cit_has_numbers + cit_has_definition + cit_has_howto +
      cit_has_comparison + cit_has_qa_format,
    dr_band         = cut(domain_rating, breaks = c(0, 40, 70, 100),
                          labels = c("Low (0-40)", "Mid (40-70)", "High (70-100)"),
                          include.lowest = TRUE)
  )
table(geo$is_top_source)
summary(geo$headings_per_1k)
table(geo$n_formats, useNA = "ifany")
table(geo$dr_band, useNA = "ifany")
# - is_top_source: TRUE when the page was the #1 source of its answer (__ pages), used in the logistic model.
# - log_words: log10 of page length, fixes the skew.
# - headings_per_1k: headings per 1,000 words, measures structure without measuring size
#   (word count and headings were 0.68 correlated). Only for pages with 100+ words. Median 4.4.
# - n_formats: how many of the 5 formats a page has (0-5). Most pages have 1-3, only 106 have all 5.
# - dr_band: Low (0-40), Mid (40-70), High (70-100) Domain Rating.
# - log_words: log10 of page length, fixes the skew. length_band was created in section 5.

geo %>%
  filter(has_content) %>%
  summarise(
    words_raw       = cor(cit_word_count, influence_pct, use = "complete.obs"),
    log_words       = cor(log_words, influence_pct, use = "complete.obs"),
    headings_raw    = cor(cit_heading_total, influence_pct, use = "complete.obs"),
    headings_per_1k = cor(headings_per_1k, influence_pct, use = "complete.obs"),
    n_formats       = cor(n_formats, influence_pct, use = "complete.obs")
  )

geo %>%
  filter(has_content) %>%
  group_by(n_formats) %>%
  summarise(top_rate = mean(is_top_source)) %>%
  ggplot(aes(x = factor(n_formats), y = top_rate)) +
  geom_col(fill = "steelblue") +
  scale_y_continuous(labels = scales::percent) +
  labs(title = "Each extra content format raises the odds of being the #1 source", x = "Number of content formats on the page", y = "Share that were the #1 source")
# - Value of new features (correlation with influence_pct): log_words 0.55 vs 0.27 for raw word count,
#   n_formats 0.43. headings_per_1k is only 0.17 vs 0.28 for raw headings, so the headings effect
#   was mostly page size.
# - Normalizing influence by platform also helped: raw influence vs word count was only 0.19.
# - Pages with no formats were the #1 source 4.9% of the time, pages with all 5 about 18%
#   (only 106 pages have all 5).

features <- c("platform", "category", "domain_type", "question_type", "domain_rating",
              "log_words", "headings_per_1k", "n_formats", "cit_has_numbers",
              "cit_has_definition", "cit_has_howto", "cit_has_comparison",
              "cit_has_qa_format", "title_question_match")

write_csv(geo, "data/processed/geo_features.csv")
# - Final feature vector for modeling: platform, category, domain_type, question_type, domain_rating,
#   log_words, headings_per_1k, n_formats, the 5 format flags and title_question_match.
# - Response variables: influence_pct (linear) and is_top_source (logistic).
# - Left out on purpose: the columns used to build influence_score.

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
