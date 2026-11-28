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
library(broom)
library(jsonlite)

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
model_df <- geo %>%
  filter(has_content) %>%
  drop_na(influence_pct, log_words, domain_rating, headings_per_1k)
nrow(model_df)

lm_geo <- lm(influence_pct ~ log_words + domain_rating + headings_per_1k +
               cit_has_numbers + cit_has_definition + cit_has_howto +
               cit_has_comparison + cit_has_qa_format +
               platform + category + domain_type,
             data = model_df)
summary(lm_geo)
# Linear model on influence_pct (percentile within platform), 11,602 pages with content and DR.
# - Page length is the strongest factor: 10x more words = about +13 percentile points.
# - Domain Rating is still slightly negative with everything else fixed (-3.3 points per 100 DR).
# - Structure helps once size is taken out: +10 headings per 1,000 words = +3.3 points.
# - Formats at the same page length: definitions (+2.4) and comparisons (+2.5) still help,
#   Q&A does nothing, how-to is slightly negative and numbers flip to negative (-2.1).
#   Most of the big format effect in section 5 was really page length.
# - Technology, healthcare and news sources are more influential than commerce.
#   Encyclopedias and academic publishing are less influential than academic sites.
# - R2 = 0.22: decent for this kind of data, influence depends a lot on things not measured here.
# - platform is only a control (the filter changed the mix), don't read it as "Google values more".

par(mfrow = c(2, 2))
plot(lm_geo)
par(mfrow = c(1, 1))
# Diagnostics:
# - Residuals vs Fitted: red line is flat at 0, so linearity is fine. The diagonal band shape and
#   predictions above 1 happen because the response is a percentile bounded between 0 and 1.
# - Q-Q: follows the line closely, the ends bend a little because of the same bounds. Good.
# - Scale-Location: the line goes down, spread gets smaller at high fitted values (heteroscedasticity),
#   again from the ceiling at 1.
# - Leverage: no points past Cook's distance, nothing pulling the model.
# - OK for describing relationships, but a bounded response is a limitation of the linear model.

mean(model_df$is_top_source)
glm_geo <- glm(is_top_source ~ log_words + domain_rating + headings_per_1k +
                 cit_has_numbers + cit_has_definition + cit_has_howto +
                 cit_has_comparison + cit_has_qa_format +
                 platform + category + domain_type,
               data = model_df, family = binomial)
summary(glm_geo)
round(exp(coef(glm_geo)), 2)
# Logistic model on is_top_source (base rate 10.9%), odds ratios with exp(coef):
# - Page length is the main driver: 10x more words almost triples the odds of being the #1 source (2.84).
# - Domain Rating has no effect on being #1 (OR 1.00, p = 0.27).
# - Structure helps a bit: +10 headings per 1,000 words = about 13% higher odds.
# - No content format is significant at 5% once length is fixed. Q&A (1.27) and numbers (0.85) are borderline.
# - Google (0.45) and Perplexity (0.36) are lower than ChatGPT just because they cite more sources per answer.
# - Finance pages have 42% higher odds than commerce, news sites 66% higher than academic.
# - Deviance only drops ~5% (7,998 to 7,580): being #1 depends a lot on things this data doesn't measure.

model_df$p_top <- predict(glm_geo, type = "response")
model_df$pred_top <- model_df$p_top >= mean(model_df$is_top_source)

cm <- table(Actual = model_df$is_top_source, Predicted = model_df$pred_top)
cm
sum(diag(cm)) / sum(cm)
cm["TRUE", "TRUE"] / sum(cm["TRUE", ])
# Evaluation with threshold = base rate (0.109), since 0.5 would predict "no" for everyone:
# - Accuracy 62.7%, sensitivity 62.7%: catches 794 of the 1,266 real #1 sources.
# - When it predicts #1 it's right 17% of the time vs 10.9% by chance, about 1.6x better than random.
# - So length and structure raise the odds, but are far from enough to predict the #1 source.

km_vars <- model_df %>%
  select(log_words, headings_per_1k, n_formats, domain_rating, title_question_match)
km_scaled <- scale(km_vars)

set.seed(123)
wss <- sapply(1:8, function(k) kmeans(km_scaled, centers = k, nstart = 10)$tot.withinss)
plot(1:8, wss, type = "b", xlab = "Number of clusters (k)", ylab = "Within-cluster sum of squares",
     main = "Elbow method")
# - Elbow bends at k = 3: big drops from 1 to 3 clusters, smaller gains after that.

set.seed(123)
km_geo <- kmeans(km_scaled, centers = 3, nstart = 25, iter.max = 50)
model_df$cluster <- factor(km_geo$cluster)

model_df %>%
  group_by(cluster) %>%
  summarise(pages        = n(),
            words        = median(10^log_words),
            headings_1k  = median(headings_per_1k),
            formats      = mean(n_formats),
            dr           = median(domain_rating),
            title_match  = mean(title_question_match),
            influence    = mean(influence_pct),
            top_rate     = mean(is_top_source))
# k-means with k = 3 on log_words, headings_per_1k, n_formats, domain_rating, title_question_match (scaled):
# - Cluster 1 "Long reference articles": ~2,800 words, most formats, DR 56. #1 source most often (14.5%).
# - Cluster 2 "Thin pages": ~490 words, no headings, few formats, DR 58. Lowest influence (0.58) and #1 rate (7.9%).
# - Cluster 3 "Focused pages from smaller sites": ~1,200 words, very structured (9 headings per 1k),
#   titles that match the question, but DR only 31. Highest average influence (0.73).
# - A focused, structured page from a smaller site can match a big site's long article,
#   and a big domain doesn't save a thin page.
model_df$cluster <- factor(km_geo$cluster, labels = c("Long reference articles", "Thin pages", "Focused, smaller sites"))

pca <- prcomp(km_scaled)
pca_df <- data.frame(pca$x[, 1:2], cluster = model_df$cluster)

ggplot(pca_df, aes(x = PC1, y = PC2, color = cluster)) +
  geom_point(alpha = 0.3, size = 0.8) +
  labs(title = "Three kinds of cited pages", color = "Cluster")

summary(pca)$importance[2, 1:2]
# - PCA keeps 60% of the information in 2 axes (PC1 34%, PC2 26%), so the plot is a fair approximation.
# - The 3 clusters sit in clearly different regions, with some overlap at the borders.

# -----------------------------------------------------------------------------
# 8. Visualization design and storytelling
# -----------------------------------------------------------------------------
theme_report <- theme_minimal(base_size = 12) +
  theme(plot.title = element_text(face = "bold"),
        plot.subtitle = element_text(color = "grey40"),
        plot.caption = element_text(color = "grey50", size = 9),
        panel.grid.minor = element_blank())

platform_colors <- c(chatgpt = "#10a37f", google = "#4285f4", perplexity = "#20808d")
platform_labels <- c(chatgpt = "ChatGPT", google = "Google AI Overviews", perplexity = "Perplexity")

# Plot 1: influence by platform
ggplot(geo, aes(x = platform, y = influence_score, fill = platform)) +
  geom_boxplot(outlier.alpha = 0.2, show.legend = FALSE) +
  scale_fill_manual(values = platform_colors) +
  scale_x_discrete(labels = platform_labels) +
  labs(title = "ChatGPT sources carry about 10x more weight",
       subtitle = "Influence score per cited source, by AI platform",
       x = NULL, y = "Influence score",
       caption = "Source: GEO Citation Lab (CC BY 4.0), 23,337 citations") +
  theme_report
ggsave("analysis/reports/fig1_platform_influence.png", width = 8, height = 5, dpi = 300)

# Plot 2: Domain Rating vs influence (question 1)
geo %>%
  filter(has_content) %>%
  ggplot(aes(x = domain_rating, y = influence_pct, color = platform)) +
  geom_point(alpha = 0.05, size = 0.6) +
  geom_smooth(method = "lm", color = "black", linewidth = 0.8) +
  facet_wrap(~ platform, labeller = as_labeller(platform_labels)) +
  scale_color_manual(values = platform_colors, guide = "none") +
  labs(title = "Stronger SEO doesn't mean more influence in AI answers",
       subtitle = "Influence percentile vs Domain Rating, pages with text only",
       x = "Domain Rating (0-100)", y = "Influence percentile within platform",
       caption = "Source: GEO Citation Lab (CC BY 4.0)") +
  theme_report
ggsave("analysis/reports/fig2_dr_influence.png", width = 9, height = 5, dpi = 300)
# - The gap near zero on Google and Perplexity is the tie of sources with zero influence (all get percentile 0).

# Plot 3: page length vs influence (question 2)
geo %>%
  filter(has_content) %>%
  group_by(platform, length_band) %>%
  summarise(median_pct = median(influence_pct), .groups = "drop") %>%
  ggplot(aes(x = length_band, y = median_pct, color = platform, group = platform)) +
  geom_line(linewidth = 1) +
  geom_point(size = 2) +
  scale_color_manual(values = platform_colors, labels = platform_labels) +
  labs(title = "Longer pages carry more weight, with diminishing returns",
       subtitle = "Median influence percentile by page length",
       x = "Page length (words)", y = "Median influence percentile", color = NULL,
       caption = "Source: GEO Citation Lab (CC BY 4.0)") +
  theme_report
ggsave("analysis/reports/fig3_length_influence.png", width = 8, height = 5, dpi = 300)

# Plot 4: format effects at the same page length (question 4)
coefs <- tidy(lm_geo, conf.int = TRUE) %>%
  filter(grepl("cit_has_", term)) %>%
  mutate(term = gsub("_", " ", sub("TRUE", "", sub("cit_has_", "", term))),
         estimate = estimate * 100, conf.low = conf.low * 100, conf.high = conf.high * 100)
coefs

ggplot(coefs, aes(x = estimate, y = reorder(term, estimate))) +
  geom_vline(xintercept = 0, linetype = "dashed", color = "grey50") +
  geom_errorbarh(aes(xmin = conf.low, xmax = conf.high), height = 0.2) +
  geom_point(size = 3, color = "steelblue") +
  labs(title = "Once page length is fixed, only definitions and comparisons help",
       subtitle = "Effect on influence percentile (points), linear model with 95% confidence intervals",
       x = "Change in influence percentile (points)", y = NULL,
       caption = "Source: GEO Citation Lab (CC BY 4.0). Controls: length, DR, structure, platform, industry, domain type") +
  theme_report
ggsave("analysis/reports/fig4_format_effects.png", width = 8, height = 5, dpi = 300)

ggplot(lift, aes(x = format, y = tools::toTitleCase(as.character(category)), fill = lift)) +
  geom_tile(color = "white") +
  geom_text(aes(label = round(lift, 1)), size = 3.5) +
  scale_fill_gradient2(low = "#d6604d", mid = "white", high = "#2166ac", midpoint = 1) +
  labs(title = "What works depends on the industry",
       subtitle = "Lift = median influence with the format / without it (above 1 helps, below 1 hurts)",
       x = NULL, y = NULL, fill = "Lift",
       caption = "Source: GEO Citation Lab (CC BY 4.0). Raw lift, not adjusted for page length") +
  theme_report
ggsave("analysis/reports/fig5_industry_formats.png", width = 8, height = 5, dpi = 300)

cluster_profile <- model_df %>%
  group_by(cluster) %>%
  summarise(influence = mean(influence_pct),
            words = median(10^log_words),
            dr = median(domain_rating),
            headings = median(headings_per_1k))

ggplot(cluster_profile, aes(x = reorder(cluster, influence), y = influence)) +
  geom_col(fill = "steelblue", width = 0.6) +
  geom_text(aes(label = paste0(round(words), " words | DR ", round(dr),
                               " | ", round(headings, 1), " headings/1k")),
            hjust = 1.05, color = "white", size = 3.5) +
  coord_flip() +
  labs(title = "Focused pages from smaller sites hold their own",
       subtitle = "Average influence percentile by page type (k-means, k = 3)",
       x = NULL, y = "Average influence percentile",
       caption = "Source: GEO Citation Lab (CC BY 4.0)") +
  theme_report
ggsave("analysis/reports/fig6_clusters.png", width = 9, height = 4, dpi = 300)


# -----------------------------------------------------------------------------
# 9. Export for the public site
# -----------------------------------------------------------------------------
# -----------------------------------------------------------------------------
# 9. Export for the public site
# -----------------------------------------------------------------------------
platform_summary <- geo %>%
  group_by(platform) %>%
  summarise(answers = n_distinct(record_id), citations = n(),
            sources_per_answer = citations / answers,
            median_influence = median(influence_score))

dr_correlation <- geo %>%
  filter(has_content) %>%
  group_by(platform) %>%
  summarise(cor_dr_influence = cor(domain_rating, influence_pct, use = "complete.obs"))

length_curve <- geo %>%
  filter(has_content) %>%
  group_by(platform, length_band) %>%
  summarise(median_pct = median(influence_pct), pages = n(), .groups = "drop")

write_json(platform_summary, "data/public/platform_summary.json", pretty = TRUE)
write_json(dr_correlation,   "data/public/dr_correlation.json",   pretty = TRUE)
write_json(length_curve,     "data/public/length_curve.json",     pretty = TRUE)
write_json(coefs,            "data/public/format_effects.json",   pretty = TRUE)
write_json(lift,             "data/public/industry_format_lift.json", pretty = TRUE)
write_json(cluster_profile,  "data/public/page_types.json",       pretty = TRUE)
# - Aggregated tables for the future public site, one JSON per finding. No raw rows, only summaries.
