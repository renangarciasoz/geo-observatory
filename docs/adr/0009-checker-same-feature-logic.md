# 0009. Checker computes features with the same logic as the dataset

## Status

Accepted

## Context

The checker compares a submitted page with benchmarks built from the dataset. That comparison is only fair if "word count" or "has a definition" means the same thing on both sides. The dataset's definitions are specific and sometimes odd: words are runs of two or more letters, a definition is any of four phrases, a comparison is "vs", "versus", "compared to" or "difference between", and the Q&A flag almost never fires because the extracted text has no newlines. The dataset also measured only the main content block from the Python readability library, not the whole page.

## Decision

`site/lib/features.ts` ports `tokenize`, `extract_structure` and `extract_quality` from `reference/pipeline/citation_features.py` line by line, including the regexes, the stop word list and the rounding. Text extraction mirrors BeautifulSoup's `get_text(" ", strip=True)`. Main content comes from Mozilla's Readability, the closest Node equivalent of the Python library. Derived values (length bands, headings per 1,000 words, number of formats) use the definitions from the R analysis. A test suite runs the port on HTML fixtures; an optional Python script runs the original functions on the same fixtures and writes expected values the tests check against.

## Consequences

- Comparisons are like for like, and the odd definitions are documented on the methodology page rather than "fixed".
- Readability implementations differ, so word counts can differ from what the dataset would have measured for the same page. Results show quartile bands, not exact ranks.
- When the dataset pipeline changes, the port and the fixtures change with it.
