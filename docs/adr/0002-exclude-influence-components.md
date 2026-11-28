# 0002. Exclude influence score components from predictors

## Status

Accepted

## Context

`influence_score` is a weighted sum of five columns in the dataset: `ref_count` (capped at 3), `first_position_ratio`, `paragraph_coverage_ratio`, `tfidf_cosine` and the mean of `bigram_overlap` and `trigram_overlap`. The weights are 0.20, 0.15, 0.20, 0.25 and 0.20 (`reference/pipeline/citation_features.py`). Any model that uses these columns as inputs would be predicting the score from its own ingredients.

## Decision

`ref_count`, `first_position_ratio`, `covered_paragraphs`, `total_answer_paragraphs`, `paragraph_coverage_ratio`, `tfidf_cosine`, `bigram_overlap` and `trigram_overlap` are never used as predictors, correlates or features. `emb_answer_cit_cosine` is not in the formula but measures the same thing (answer to page similarity) and is kept out of the baseline models too; it is a backlog item as a separate layer.

## Consequences

- The models use page features only: length, structure, formats, Domain Rating, industry, domain type, title match.
- R-squared is modest (0.22) because the outcome depends on things the page features don't capture. That is the honest number.
- The checker cannot compute an influence score for a submitted page, since every component needs the AI answer.
