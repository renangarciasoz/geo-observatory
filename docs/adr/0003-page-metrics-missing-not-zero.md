# 0003. Page metrics are missing, not zero, when the page wasn't read

## Status

Accepted

## Context

The pipeline wrote 0 into every page metric when a page could not be fetched (`fetch_ok = FALSE`, 5,594 rows, mostly HTTP 403 and 401). Another 635 pages downloaded but came back empty, probably JavaScript-rendered or blocked. About 1,000 YouTube pages were "read" but only the site footer (about 21 words) was captured, which showed up as a spike at exactly 21 words. In total 7,224 rows have no usable page content. Left as zeros, they would pull every average down and create a fake "short pages have no influence" effect.

## Decision

A `has_content` flag is TRUE only when `fetch_ok` is TRUE, `cit_word_count` is above 0 and the domain is not youtube.com. For rows with `has_content = FALSE`, every `cit_*` metric is set to NA. The rows stay in the table for platform and domain level questions (citations per answer, domain types, Domain Rating) and drop out of every page level analysis.

## Consequences

- Page level results are based on 16,113 pages with content (69% of the cleaned table).
- The length curve starts at "under 100 words" with real short pages, not with unread pages.
- The checker refuses video URLs and warns on very short or JavaScript-only pages instead of comparing them silently.
