# 0004. Domain Rating joined by domain and rescaled to 0 to 100

## Status

Accepted

## Context

The features file has no authority metric. The three `*_results_with_prompt.csv` files have a DataForSEO Domain Rank per cited domain on a 0 to 1,000 scale, with Ahrefs DR times 10 as a fallback (`最终评级(Final_DR)`). Backlinks and referring domains are never numeric, and organic traffic exists only for the Ahrefs fallback rows. The SEO files also have repeated header rows (ChatGPT) and column-shifted rows (Perplexity).

## Decision

Read the three SEO files as text, keep only the cited domain and Final_DR, convert Final_DR to numeric (which drops the broken rows), keep one value per domain, and left-join to the features file by `domain`. Divide by 10 so the scale matches the usual 0 to 100 Domain Rating. Drop backlinks, referring domains, traffic and keywords.

## Consequences

- 91.8% of rows get a Domain Rating; 1,916 rows stay NA (domains the SEO tool couldn't rate) and drop out of models that use DR.
- Domain Rating is a property of the domain, not the page, so pages from the same site share one value.
- The scale is comparable with what SEO tools show, so "DR 31" on the site means what readers expect.
