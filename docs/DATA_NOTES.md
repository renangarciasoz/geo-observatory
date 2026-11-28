# Data notes

Audit of the raw files in `data/raw` at source commit `c4c7bf5` (2026-11-25). Nothing was transformed. Checks were run with a read-only Python script; the R audit in step 2 of `analysis/class_project.R` should reproduce these numbers.

## Files

| File | Bytes | Rows (excl. header) | Columns | BOM | Line endings |
| --- | --- | --- | --- | --- | --- |
| features_all_platforms_72.csv | 12,777,913 | 23,745 | 72 | yes | CRLF |
| chatgpt_results_with_prompt.csv | 1,439,103 | 4,063 | 19 | yes | LF |
| Google_results_with_prompt.csv | 2,619,621 | 7,290 | 19 | yes | CRLF |
| perplexity_results_with_prompt.csv | 3,424,866 | 9,844 | 19 | yes | CRLF |

Format checks, all four files:

- Valid UTF-8 throughout. Every file starts with a UTF-8 byte order mark (BOM). Without BOM handling the first column name reads as `﻿record_id` or `﻿文件名`. In R, `readr::read_csv` strips it; base `read.csv` needs `fileEncoding = "UTF-8-BOM"`.
- Comma separated, double-quote quoting. Every row parses to the expected number of fields. No embedded newlines inside quoted fields.
- The ChatGPT SEO file uses LF line endings; the other three use CRLF. Readers handle this, but it matters for `wc -l` and diffs.

## features_all_platforms_72.csv

One row is one citation inside one answer. 23,745 rows, 72 columns, as expected.

Column groups:

| Columns | What |
| --- | --- |
| 1 to 5 | `record_id` (answer id, 1,751 distinct), `platform`, `category`, `question`, `question_type` |
| 6 to 11 | Answer-level: `answer_word_count`, `answer_char_count`, `total_citations`, `answer_heading_count`, `answer_list_item_count`, `answer_has_table` |
| 12 to 23 | Citation identity and fetch: `citation_index`, `url`, `display_name`, `cit_title`, `fetch_ok`, `status_code`, `error_class`, `domain`, `domain_tld`, `domain_type`, `path_depth`, `url_has_query_keyword` |
| 24 to 53 | Page features (`cit_*`): length, headings h1 to h6, paragraphs, lists, tables, images, links, bold, code, `title_question_match`, `cit_info_density`, `cit_has_numbers`, `cit_has_definition`, `cit_has_qa_format`, `cit_has_howto`, `cit_has_comparison`, `cit_language`, `cit_avg_sentence_length`, `cit_unique_word_ratio` |
| 54 to 61 | Influence components: `ref_count`, `first_position_ratio`, `covered_paragraphs`, `total_answer_paragraphs`, `paragraph_coverage_ratio`, `tfidf_cosine`, `bigram_overlap`, `trigram_overlap` |
| 62 to 66 | `influence_score`, `influence_rank`, `same_domain_count`, `domain_is_unique`, `rank_by_ref_count` |
| 67 to 68 | Embedding similarity: `emb_answer_cit_cosine`, `emb_question_cit_cosine` |
| 69 to 72 | LLM labels: `llm_semantic_role`, `llm_relevance_score`, `llm_content_quality`, `llm_influence_type` |

Counts worth knowing:

| Field | Values |
| --- | --- |
| platform | perplexity 10,775; google 8,476; chatgpt 4,494 |
| answers (distinct record_id per platform) | perplexity 602; chatgpt 594; google 555 |
| citations per answer (median, max) | chatgpt 7, 19; google 15, 45; perplexity 18, 37 |
| fetch_ok | True 18,151; False 5,594 (23.6%) |
| status_code | 200: 18,249; 403: 3,579; 401: 703; blank: 524; others small |
| category | blank 6,706 (28.2%); A_healthcare 3,124; A_local 2,836; A_technology 2,786; A_news 2,779; A_commerce 2,769; A_finance 2,745 |
| cit_language | en 17,743; blank 5,594; zh 408 |
| question_type | other 7,856; what_is 4,764; why 4,713; which 2,711; comparison 2,281; how_to 760; list 384; opinion 276 |
| domain_type | commercial 15,173; nonprofit 2,621; news_media 2,180; academic 1,178; government 973; ugc_platform 554; encyclopedia 538; others under 210 |
| influence_score | min 0, median 0.044, max 0.716 |
| influence_rank | max 19 (chatgpt), 45 (google), 37 (perplexity) |
| url | 4,515 values (19.0%) contain `utm_`; 17,599 distinct URLs |
| llm_semantic_role, llm_influence_type | blank in 275 rows; the label sets are long tails (19 and 18 distinct values) with a few dominant ones |

No Domain Rating column exists in this file. It has to be joined from the SEO files (see below).

## The three *_results_with_prompt.csv files

One row is one cited domain for one prompt, with domain metrics from DataForSEO or Ahrefs. All three share the same 19 Chinese headers:

| # | Header | English | Notes |
| --- | --- | --- | --- |
| 1 | 文件名 | file name (question id) | e.g. `A_commerce42`. Letter prefix is the question set, number is the question index |
| 2 | prompt | prompt | the question text, same strings as `question` in the features file |
| 3 | 是否触发搜索 | search triggered | 是 = yes, 否 = no |
| 4 | 引用域名 | cited domain | join key to `domain` in the features file |
| 5 | DataForSEO_状态 | DataForSEO lookup status | 成功 = success, 网络异常 = network error, 无数据 = no data |
| 6 | 网站标题(Title) | site title | |
| 7 | 网站描述(Description) | site description | |
| 8 | 域名评级(Domain Rank) | DataForSEO domain rank | 0 to 1000 scale |
| 9 | 语言(Language) | site language | ISO code |
| 10 | 国家(Country) | site country | ISO code |
| 11 | 技术栈详情(Technologies) | technology stack | pipe-separated text, mostly `[null]` |
| 12 | Ahrefs排名(Rank) | Ahrefs rank | only for Ahrefs rows |
| 13 | 总外链(Backlinks) | total backlinks | never numeric: blank or `-` |
| 14 | 引荐域名(RefDomains) | referring domains | never numeric: blank or `-` |
| 15 | 自然流量(Org_Traffic) | organic traffic | only for Ahrefs rows |
| 16 | 自然关键词(Org_Keywords) | organic keywords | only for Ahrefs rows |
| 17 | 最终评级(Final_DR) | final domain rating | DataForSEO rank if present, else Ahrefs DR x 10. 0 to 1000 scale |
| 18 | 评级数据来源 | rating data source | DataForSEO, Ahrefs_Converted, 无数据 = no data |
| 19 | 网站类型 | site type | 官网 = official or corporate site, 新闻 = news, 行业垂类 = industry vertical, 测评类 = review site, blog, 电商 = e-commerce, 其他 = other |

Value checks:

| Check | chatgpt | Google | perplexity |
| --- | --- | --- | --- |
| rows | 4,063 | 7,290 | 9,844 |
| distinct prompts / file names | 585 / 588 | 599 / 602 | 599 / 602 |
| search triggered = 否 (no) | 8 | 2 | 0 |
| empty cited domain | 8 | 30 | 0 |
| Final_DR numeric (min, median, max) | 3,950 (1, 592, 1000) | 6,352 (5, 526, 1000) | 8,000 (5, 542, 1000) |
| rating source: DataForSEO / Ahrefs_Converted / no data | 3,181 / 769 / 113 | 5,894 / 458 / 938 | 7,879 / 932 / 4 (+1,029 blank) |
| Backlinks, RefDomains numeric | 0 | 0 | 0 |
| Org_Traffic numeric | 741 | 480 | 932 |

File-specific problems found:

- ChatGPT file: 16 rows are repeated header rows inside the data (every field equals its column name). Drop rows where 文件名 equals `文件名`.
- ChatGPT file: inconsistent question-set prefixes. `Atechnology` and `Anews` appear alongside `A_technology` and `A_news`. Normalise before grouping by set.
- Perplexity file: roughly 1,100 rows have values shifted across columns. Symptoms: `DataForSEO_状态` holds `en`, `US`, `707` or a technology string (about 1,145 blank plus a few hundred misplaced), `网站类型` holds `成功` (380 rows), `语言(Language)` holds `US` or `WW`. Field counts are still 19, so the shift happened upstream, not in the CSV writer. Detect by checking that `DataForSEO_状态` is one of the three expected values and that `Final_DR` is numeric.
- Google file: cleanest of the three. No repeated headers, no shifted rows found.

## Joining Domain Rating to the features file

Keys: `question` to `prompt`, and `domain` to `引用域名`, within platform.

| Platform | Features rows | Match on (question, domain) | Match on domain only | Domains with more than one Final_DR |
| --- | --- | --- | --- | --- |
| chatgpt | 4,494 | 3,763 (83.7%) | 4,494 (100%) | 27 of 1,571 |
| google | 8,476 | 8,476 (100%) | 8,476 (100%) | 0 of 2,761 |
| perplexity | 10,775 | 10,100 (93.7%) | 10,722 (99.5%) | 14 of 3,067 |

Domain Rating is a property of the domain, so a join on (platform, domain) with one value per domain is enough. 1,191 features rows have a `question` that does not appear as a `prompt` in any SEO file.

## Research aggregates (2026-11-28)

`site/scripts/research/build.ts` reads `data/processed/geo_features.csv` (the cleaned table from the R analysis, 23,337 rows, 76 columns) and writes eight JSON files to `data/public`; the method for each is in `data/public/README.md`. Rules: bootstrap 95% CIs with a fixed seed for every rate, median or difference; groups under 30 suppressed and listed; influence compared as the within-platform percentile; the influence score's components never used as features; counts and statistics only, no domains or text.

Things worth knowing when reading those files:

- 31% of citations have no usable text: 24% failed to fetch (mostly 403 and 401), 4.3% are video pages, 2.7% fetched but came back empty. User-content platforms are unreadable almost entirely (99.8%), academic publishing more than half.
- The refit of the report's two models reproduces the R numbers exactly (n 11,602, R-squared 0.218, base rate 0.109, accuracy 0.627, precision 0.171), so the TypeScript OLS and IRLS can stand in for the R output in later refreshes.
- Structure within a length band is weak: headings per 1,000 words has a Spearman rho around 0.18 with the influence percentile, lists around 0.13, tables around 0.04, words per paragraph around 0. Report these as weak or null.
- Within the same answer, the top source is longer than the median of the other cited pages in 72% of answers (95% CI 70 to 75), but has more formats in only 53% (CI 50 to 55), which is chance level.

## Known issues to handle in cleaning

1. `influence_score = 0.20 * min(ref_count / 3, 1) + 0.15 * (1 - first_position_ratio) + 0.20 * paragraph_coverage_ratio + 0.25 * tfidf_cosine + 0.20 * (bigram_overlap + trigram_overlap) / 2`. Confirmed in `reference/pipeline/citation_features.py` (weights at line 377) and documented in `reference/pipeline/analyze_influence.py` (line 476). The component columns `ref_count`, `first_position_ratio`, `covered_paragraphs`, `total_answer_paragraphs`, `paragraph_coverage_ratio`, `tfidf_cosine`, `bigram_overlap`, `trigram_overlap` must not be used as predictors. `emb_answer_cit_cosine` is not in the formula but measures the same thing (answer to page similarity); treat it with care.
2. Influence differs a lot by platform. ChatGPT cites fewer sources (median 7 per answer, max rank 19) than Google (median 15) and Perplexity (median 18), so each citation carries more weight. Compare within platform or within the same answer (`record_id`).
3. Rows with `fetch_ok = FALSE` (5,594 rows, 23.6%) have every page metric stored as 0. Confirmed for all 23 `cit_*` numeric columns plus `title_question_match`, `tfidf_cosine`, `bigram_overlap`, `trigram_overlap` and both embedding cosines. They are really missing. `cit_language` is blank in exactly these rows. Most failures are HTTP 403 (3,579) and 401 (703), so blocked sites, not dead pages.
4. `category` is blank for 6,706 rows (28.2%). This is not random: it is exactly the B, C and D question sets. Only the A_* sets (healthcare, local, technology, news, commerce, finance) carry an industry label. Industry comparisons (RQ5) can only use the A sets. B, C and D rows are still usable for the other questions.
5. 408 pages are Chinese (`cit_language = zh`). Word counts and n-gram features are not comparable with English pages. Decide whether to exclude them or flag them.
6. Domain Rating (`最终评级(Final_DR)`) is on a 0 to 1000 scale (DataForSEO), with Ahrefs DR x 10 as fallback. `Backlinks` and `RefDomains` are never numeric (blank or `-`). `Org_Traffic`, `Org_Keywords` and Ahrefs rank exist only for the Ahrefs fallback rows (about 10% of rows).
7. 4,515 URLs (19%) carry `?utm_source` and other tracking parameters. Strip query parameters before counting distinct pages or grouping by URL. `domain` is already clean.
8. The dataset only has cited pages. It explains influence among cited pages, not why a page gets cited at all. Pages that were never cited are not observed, so nothing here supports claims about getting cited.
9. SEO file cleanup (from the audit above): drop the 16 repeated header rows in the ChatGPT file, drop or repair the shifted rows in the Perplexity file, normalise the `Atechnology` and `Anews` prefixes.
10. `llm_*` label columns are long-tail free text from an LLM. Collapse to the top few categories before plotting.
