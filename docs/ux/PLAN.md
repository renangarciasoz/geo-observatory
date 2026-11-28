# UX plan: GEO page checker and findings site

Status: draft for review. No app code is written until this is approved.

## 1. What we have to work with

### Public JSON files (data/public)

All six files are arrays of objects. Only aggregates, no rows.

| File | Shape | Used by |
| --- | --- | --- |
| platform_summary.json | 3 rows: `platform`, `answers`, `citations`, `sources_per_answer`, `median_influence` | /platforms |
| dr_correlation.json | 3 rows: `platform`, `cor_dr_influence` (within-platform correlation of DR with influence percentile, all negative, -0.10 to -0.17) | /seo |
| length_curve.json | 18 rows: `platform` x `length_band` (`<100`, `100-500`, `500-1k`, `1k-2k`, `2k-5k`, `5k+`), `median_pct`, `pages` | /length, /check |
| format_effects.json | 5 rows: `term` (numbers, definition, howto, comparison, qa format), `estimate`, `conf.low`, `conf.high`, `p.value` in percentile points, from the linear model with length, DR, structure, platform, industry and domain type as controls | /formats, /check suggestions |
| industry_format_lift.json | 30 rows: `category` (6 industries) x `format` (5), `FALSE`, `TRUE` (median influence without and with), `lift` | /formats heatmap |
| page_types.json | 3 rows: `cluster` name, `influence` (mean percentile), `words` (median), `dr` (median), `headings` (median headings per 1,000 words) | /page-types, /check |

Missing for the checker and built in step 3: `benchmarks.json`, the profile of top sources vs the rest per length band and industry.

### What the dataset measured, and what the checker can port

From `reference/pipeline/fetch_utils.py` and `citation_features.py`:

- Pages were fetched with a desktop Chrome user agent, 15 s timeout, 3 retries, and a Playwright fallback for JS challenges.
- The stored HTML is not the full page. It is the main content block from the Python `readability-lxml` library (`Document(html).summary()`), and the page title is `Document.short_title()`.
- Text is `BeautifulSoup.get_text(" ", strip=True)` over that block: every text node stripped, empties dropped, joined with single spaces. Script, style and template text is excluded.
- Words are `[a-zA-Z一-鿿]{2,}` tokens, lowercased. Numbers and one-letter words do not count.

Portable to TypeScript with the same logic (site/lib/features.ts):

| Metric | Dataset logic | Port |
| --- | --- | --- |
| word_count, char_count | tokens as above, `len(text)` | yes, same regex |
| headings h1 to h6, total | count of tags | yes |
| paragraph_count, avg_para_words | `<p>` count, mean tokens per `<p>` | yes |
| list_count, list_item_count, list_density | `ul`+`ol`, `li`, `li / max(p, 1)` | yes |
| table_count, image_count, link_count, bold_count, code_block_count | tag counts (`a[href]`, `strong`+`b`, `pre`+`code`) | yes |
| has_numbers | `\d+[\.,]?\d*\s*%` or `\$\s*[\d,]+` or `\d{4,}` | yes |
| has_definition | `is a `, `refers to `, `defined as `, `means ` (case-insensitive) | yes |
| has_qa_format | `?` then newline, or text starting with what/how/why/when | yes, note it almost never fires because text has no newlines |
| has_howto | `step \d`, `how to `, `first ... then` | yes |
| has_comparison | `vs`, `compared to `, `versus `, `difference between ` | yes |
| title_question_match | shared tokens between title and question / question tokens | yes, needs the optional question |
| info_density, avg_sentence_length, unique_word_ratio, language | regex only | yes, language shown only as a warning |

Not portable, and not shown as metrics: influence score and its components (needs the AI answer), embeddings, LLM labels, Domain Rating (no API, and the analysis found it does not raise influence), domain_type (rule list is crude, keep internal only).

Fidelity caveat for ADR 0009: Node has no port of `readability-lxml`. The closest is Mozilla's `@mozilla/readability`, a different implementation of the same idea. Main-content boundaries will differ on some pages, so word counts can differ from what the dataset would have measured. The plan is to use Mozilla Readability, say so on the methodology page, and show the band ("within the typical range") rather than exact ranks.

## 2. User flow

```text
land on /
  -> paste a URL in the composer
     optional: "What question should this page answer?" (text)
     optional: industry (select: not sure, commerce, finance, healthcare, local, news, technology)
  -> submit (Enter or button)
  -> /check?url=...&q=...&industry=...  loading state (skeleton, 1 to 12 s)
  -> results
       a. summary verdict + page type
       b. metrics vs top sources in the same length band and industry
       c. formats present / missing
       d. suggestions, each linking to a finding page
       e. what we can't measure
  -> finding pages (/length, /formats, ...) and back to results (state in the URL, nothing stored)
```

The results URL only carries the submitted URL and question. Nothing about the page is stored server side. Reloading re-fetches.

## 3. Wireframes

### Home (/)

```text
+----------------------------------------------------------------------+
|  geo-observatory                      Findings  Methodology  About   |
|                                                                      |
|                                                                      |
|         Will AI answers lean on your page?                           |
|         Paste a URL. We measure what the most cited pages have       |
|         in common and tell you where yours stands.                   |
|                                                                      |
|   +--------------------------------------------------------------+   |
|   |  https://                                            [Check] |   |
|   |  + add the question this page should answer   + industry    |   |
|   +--------------------------------------------------------------+   |
|                                                                      |
|   ( Check my page ) ( What does ChatGPT reward? ) ( Does SEO help? ) |
|   ( See the data )                                                   |
|                                                                      |
|   We don't store your page. Only metrics come back.                  |
|                                                                      |
|   ------------------------------------------------------------------ |
|   What we found                                 23,337 citations     |
|                                                                      |
|   +------------------------+  +------------------------+             |
|   | [platforms]            |  | [seo]                  |             |
|   | ChatGPT sources carry  |  | Stronger SEO doesn't   |             |
|   | 10x more weight        |  | mean more influence    |             |
|   | 7 vs 17 sources/answer |  | correlation -0.10 to   |             |
|   |                        |  | -0.17 on every platform|             |
|   | Read more ->           |  | Read more ->           |             |
|   +------------------------+  +------------------------+             |
|   +------------------------+  +------------------------+             |
|   | [length]               |  | [formats]              |             |
|   | Longer pages carry more|  | Definitions and        |             |
|   | weight, up to a point  |  | comparisons help at    |             |
|   |                        |  | the same length        |             |
|   +------------------------+  +------------------------+             |
|   +------------------------+                                         |
|   | [page types]           |                                         |
|   | A focused page from a  |                                         |
|   | small site holds its   |                                         |
|   | own                    |                                         |
|   +------------------------+                                         |
|                                                                      |
|   How it works                                                       |
|   1. We fetch your page like a crawler would.                        |
|   2. We measure it the same way the dataset was measured.            |
|   3. We compare it with the top sources of similar length.           |
|                                                                      |
|   FAQ  (native details/summary)                                      |
|   > Do you store my page?                                            |
|   > Why no Domain Rating?                                            |
|   > Is this a ranking score?                                         |
|   > Which AI engines does this cover?                                |
|                                                                      |
|   footer: Data: GEO Citation Lab (CC BY 4.0) . GitHub . Methodology  |
+----------------------------------------------------------------------+
```

Chips: "Check my page" focuses the composer. "What does ChatGPT reward?" goes to /platforms. "Does SEO help?" goes to /seo. "See the data" goes to /methodology#data.

Mobile: same order, one column, composer full width, chips wrap to two rows, cards stack.

### Loading (/check)

```text
+----------------------------------------------------------------------+
|  <- Back                                                             |
|                                                                      |
|  Checking example.com/guide ...                                      |
|  Fetching the page  [====------]  then measuring, then comparing     |
|                                                                      |
|  +-------------------------------+  +-----------------------------+  |
|  | ░░░░░░░░░░░░ (skeleton)       |  | ░░░░░░░░░░░ (skeleton)      |  |
|  +-------------------------------+  +-----------------------------+  |
|  | ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ |  |
|  +---------------------------------------------------------------+  |
|                                                                      |
|  Usually takes a few seconds. Slow sites can take up to 12.          |
+----------------------------------------------------------------------+
```

The three steps are shown as text, not a fake percentage. `aria-live="polite"` on the status line.

### Results (/check)

```text
+----------------------------------------------------------------------+
|  <- Check another page                                               |
|                                                                      |
|  example.com/guide/how-to-x                     fetched in 2.1 s     |
|  "How do I x?"  .  Industry: technology  [change]                    |
|                                                                      |
|  +---------------------------------------------------------------+   |
|  | Closest page type: Focused page from a smaller site           |   |
|  | ~1,200 words, lots of structure. Pages like this had the      |   |
|  | highest average influence in the data.        Page types ->   |   |
|  +---------------------------------------------------------------+   |
|                                                                      |
|  Your page vs top sources (1k-2k words, technology)                  |
|  Top sources = pages that were the #1 source of their answer.        |
|                                                                      |
|  Metric              You      Top sources (p25 - p75)     Where      |
|  ------------------------------------------------------------------- |
|  Words               1,340    900 ----[====|====]---- 1,800   within |
|  Headings / 1k       2.2      3.1 ----[====|====]---- 9.4     below  |
|  Paragraphs          18       12 -----[====|====]---- 34      within |
|  Lists               3        2 ------[====|====]---- 8       within |
|  Tables              0        0 ------[=|=]---------- 1       within |
|  Links               24       8 ------[====|====]---- 40      within |
|  Title match         0.40     0.25 ---[====|====]---- 0.60    within |
|                                                                      |
|  Content formats                                                     |
|  [x] numbers   [x] definition   [ ] comparison   [x] how-to  [ ] Q&A |
|  Top sources in this group: 78% numbers, 64% definition,             |
|  41% comparison, 35% how-to, 6% Q&A                                  |
|                                                                      |
|  What pages like yours tend to do                                    |
|  +---------------------------------------------------------------+   |
|  | Add a direct comparison.                                      |   |
|  | At the same length, pages with a comparison sat about 2.5     |   |
|  | percentile points higher. 41% of top sources here have one.   |   |
|  |                                               Formats ->      |   |
|  +---------------------------------------------------------------+   |
|  | Add a few headings.                                           |   |
|  | Your page has 2.2 headings per 1,000 words. Top sources in    |   |
|  | this band have 3 to 9. +10 per 1,000 words was worth about    |   |
|  | +3 points.                                   Length ->        |   |
|  +---------------------------------------------------------------+   |
|                                                                      |
|  What we can't measure                                               |
|  . Domain Rating (and the data says it doesn't raise influence)      |
|  . The actual AI answer, so no influence score for your page         |
|  . Video, images, or anything JavaScript renders after load          |
|                                                                      |
|  This compares page features. It is not a ranking score and does    |
|  not predict whether your page will be cited.                        |
+----------------------------------------------------------------------+
```

Range bars are SVG with text values beside them, so they work without color and in dark mode. "Where" is one of `below`, `within`, `above` the p25 to p75 band of top sources.

### Finding page (one layout for /platforms, /seo, /length, /formats, /page-types)

```text
+----------------------------------------------------------------------+
|  <- All findings                                  Finding 3 of 5     |
|                                                                      |
|  Longer pages carry more weight, up to a point                       |
|  Median influence percentile by page length, per platform            |
|                                                                      |
|  +---------------------------------------------------------------+   |
|  |  [line chart: 3 platform lines, 6 length bands]               |   |
|  |  o ChatGPT  o Google AI Overviews  o Perplexity               |   |
|  +---------------------------------------------------------------+   |
|  Source: GEO Citation Lab (CC BY 4.0)                                |
|                                                                      |
|  Influence rises with length on all three platforms. Pages under     |
|  100 words are barely used. Gains flatten after about 2,000 words,   |
|  and ChatGPT dips a little past 5,000.                               |
|                                                                      |
|  Caveat: influence is based on text overlap with the answer, so      |
|  longer pages have more text to match. Part of this is the score.    |
|                                                                      |
|  Check your page's length ->                                         |
|                                                                      |
|  <- Does SEO help?                        Which formats help? ->     |
+----------------------------------------------------------------------+
```

Charts per page:

- /platforms: horizontal bars, sources per answer and median influence side by side, platform colors.
- /seo: three bars of correlation (all negative) with a zero line. Simple on purpose.
- /length: line chart from length_curve.json.
- /formats: dot and interval chart from format_effects.json, plus a 6 x 5 heatmap from industry_format_lift.json with the lift number in each cell.
- /page-types: three cards with the profile numbers and a small bar of mean influence.

### Methodology (/methodology)

```text
+----------------------------------------------------------------------+
|  Methodology                                                         |
|                                                                      |
|  On this page: Data . Cleaning . Influence . Percentiles .           |
|                Checker . Limitations                                 |
|                                                                      |
|  Data                                                                |
|  602 prompts, 3 platforms, 23,745 citation records, 72 features.     |
|  Collected by GEO Citation Lab (link, license, snapshot commit).     |
|                                                                      |
|  Cleaning                                                            |
|  short list: metrics set to missing when the page wasn't read        |
|  (7,224 rows), Chinese pages dropped, DR joined by domain and        |
|  rescaled to 0-100, parsing errors removed.                          |
|                                                                      |
|  How influence is measured                                           |
|  formula in words + the five parts, and why they're not predictors   |
|                                                                      |
|  Percentiles within platform                                         |
|  why raw influence can't be compared across platforms                |
|                                                                      |
|  How the checker measures your page                                  |
|  readability extraction, same regexes, Mozilla vs Python caveat,     |
|  benchmark groups and the minimum group size                         |
|                                                                      |
|  Limitations                                                         |
|  only cited pages . correlation not causation . one snapshot .       |
|  English only . text-based score can't see video                     |
+----------------------------------------------------------------------+
```

/about: one column, who made it, the UCLA class origin, repo link, license, attribution line, contact.

## 4. Visual direction

Note: the frontend-design plugin is not installed in this environment (it appears in an old config backup only). The direction below follows the brief and the jota.ai reference. If you install the plugin before step 1, I will run it over this section first.

Feel: calm, near-white, one column, big type, lots of air. Content first, chart colors are the only strong colors.

Type:

- UI and body: Geist Sans (npm `geist`, served locally, no external font request). Fallback: system-ui.
- Numbers and metric values: Geist Mono, tabular figures.
- Scale: headline 44/52 px desktop, 32/40 mobile, weight 600, tight letter spacing. Section titles 24/32. Body 16/26. Small 14/20. Max line length 68 ch.

Palette (CSS variables, light first, dark overrides):

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| bg | #f5f5f5 | #0f0f0f | page |
| surface | #ffffff | #1a1a1a | cards, composer |
| border | #e5e5e5 | #2a2a2a | 1 px lines, no shadows |
| text | #171717 | #ededed | body |
| muted | #6b6b6b | #a3a3a3 | subtitles, source lines (4.5:1 on bg) |
| accent | #c2410c | #fb923c | links, focus ring, active chip |
| ok / warn | #15803d / #b45309 | #4ade80 / #fbbf24 | "within" / "below" labels, always with text |
| ChatGPT | #10a37f | same | charts only |
| Google AI Overviews | #4285f4 | same | charts only |
| Perplexity | #20808d | same | charts only |

Platform colors are fixed by the brief. The accent is warm on purpose so it never reads as a platform.

Spacing and shape:

- 4 px base. Section gap 96 px desktop, 64 px mobile. Content max width 720 px, card grids 1040 px.
- Radii: cards 16 px, composer 24 px, chips and tags 999 px, buttons 12 px.
- Borders instead of shadows. One subtle shadow on the composer only.
- Motion: 150 ms ease on hover and focus. Respect `prefers-reduced-motion`.

Components:

- Composer: URL field with a visible label, "Check" button, two expandable optional rows (question, industry). Enter submits. Error text under the field.
- Chip: pill button, border, icon-free. Active state uses the accent.
- Tag: small pill for feature names ("numbers", "definition") on cards and results.
- Card: surface, border, 24 px padding, title, two lines, "Read more" link that covers the card.
- MetricRow: label, your value (mono), range bar (SVG, p25 to p75 with median tick), "where" label.
- Verdict: inline pill with text ("within", "below", "above"), never color alone.
- Callout: bordered box for caveats and "what we can't measure".
- Chart: wrapper with title (the finding), subtitle, chart, source line, `role="img"` and `aria-label` describing the finding, plus a visually hidden data table.
- FAQ: native `details` and `summary`.
- Theme: follows system, with a toggle in the footer. Stored in `localStorage` only.

Copy rules: second person, present tense, "pages like this tend to", never "will rank" or "guaranteed". Numbers rounded to what matters (percentile points, no decimals beyond one).

## 5. Edge cases

| Case | Detect | What the user sees |
| --- | --- | --- |
| Not a URL / no scheme | parse fails, or scheme not http(s) | inline error under the field: "That doesn't look like a web address. Paste a full link like `https://example.com/page`." We add `https://` when the scheme is missing and the host looks valid. |
| Private, loopback, link-local or metadata address, non-standard port | DNS resolve + IP range check on every hop | "We can only check public web pages." No details about which range matched. |
| Can't be fetched (DNS fail, timeout, connection refused, TLS error) | fetch error class | "We couldn't reach this page (timed out after 10 s / the site refused the connection). Try again later or check the link." Retry button. |
| Blocked page (401, 403, 429, Cloudflare challenge text) | status code or the JS challenge signatures from fetch_utils.py | "This site blocked our crawler. About a quarter of cited pages in the dataset did the same, so that alone doesn't mean AI engines can't read it." Link to /methodology#limitations. |
| 404 / 5xx | status | "The page returned an error (404)." |
| Not HTML (PDF, image, JSON) | content type | "We only measure HTML pages." |
| Too big | > 3 MB | "This page is over 3 MB. We measure the first 3 MB only." (continue, flag it) |
| JS-only content | readable text under 50 words but HTML over 100 KB, or many `<script>` tags and an app root div | results shown with a warning: "Most of this page is rendered by JavaScript. We measured what a plain crawler sees, which is close to what the dataset saw." |
| Very short page | word_count < 100 | results with a warning and no headings-per-1k value (the analysis only computed it for 100+ words). Suggestion leads with length. |
| Non-English page | language heuristic (Chinese ratio from the pipeline) plus a simple Latin-script stopword check | results with a warning: "The dataset is English only, so the comparison is weaker for this page." Format regexes are English and may miss. |
| YouTube or video URL | host in youtube.com, youtu.be, vimeo.com, tiktok.com | no fetch. "We can't measure video. The dataset's influence score is text-based, and YouTube pages were dropped from the analysis." Link to /methodology. |
| Redirect chain | more than 3 hops | "Too many redirects." Each hop is re-checked against the IP rules. |
| Rate limit | per-IP counter | "Too many checks from your network. Try again in a minute." (HTTP 429) |
| Question given but no title match possible (no title) | title empty | title match row hidden, note "No title found on the page." |

## 6. Technical choices to confirm before step 1

1. Main-content extraction: `@mozilla/readability` on a `linkedom` DOM (light, no jsdom). Then text extraction and features replicate BeautifulSoup and the pipeline regexes exactly on that block.
2. Industry input: optional select on the composer, default "not sure" which compares against all industries. Needed because the benchmark groups are length band x industry.
3. Benchmarks script in TypeScript (`scripts/build_benchmarks.ts`, run with `tsx` from the site's devDependencies, streaming `csv-parse`). Reason: Node is the only runtime guaranteed here and on Vercel, pandas is not installed. Output shape:

```json
{
  "generated_at": "2026-11-28",
  "source": "data/processed/geo_features.csv, pages with content",
  "min_group_size": 30,
  "length_bands": ["<100", "100-500", "500-1k", "1k-2k", "2k-5k", "5k+"],
  "industries": ["all", "commerce", "finance", "healthcare", "local", "news", "technology"],
  "groups": [
    {
      "length_band": "1k-2k",
      "industry": "technology",
      "n_top": 142,
      "n_rest": 1180,
      "top":  { "word_count": { "p25": 1180, "p50": 1420, "p75": 1740 }, "headings_per_1k": { "...": 0 },
                "formats": { "numbers": 0.78, "definition": 0.64, "comparison": 0.41, "howto": 0.35, "qa_format": 0.06 } },
      "rest": { "...": 0 }
    }
  ]
}
```

   Metrics: word_count, headings_per_1k, paragraph_count, avg_para_words, list_count, list_item_count, table_count, image_count, link_count, title_question_match, n_formats. Groups under 30 top sources fall back to the "all" industry row for that band, and the JSON records that fallback.
4. Page type assignment: nearest centroid on standardized log10(words) and headings per 1,000 words, using the medians in page_types.json. DR is not used. This is an approximation of the R clustering (which used five variables); exporting the exact centroids is a backlog item.
5. Unit tests: vitest with small HTML fixtures and expected values derived by hand from the Python regexes. `bs4` and `lxml` are not installed in this environment, so I will also add `scripts/crosscheck_features.py` that runs the original pipeline functions on the same fixtures and writes `expected.json`. You run it once locally with `pip install beautifulsoup4 lxml`, and the test suite reads that file when present.
6. Rate limiting: in-memory sliding window per IP per serverless instance (10 checks per minute). Good enough to stop casual abuse. Upstash or Vercel KV is a backlog item if the site gets traffic.
7. Charts: Recharts for the line, bar and dot-interval charts. The heatmap and the results range bars are plain SVG, since Recharts has no heatmap and the bars are tiny.
8. Fetching: undici with a custom `lookup` so every resolved address is checked before connecting, manual redirect handling (max 3), 10 s total timeout, 3 MB cap, user agent `geo-observatory-checker/0.1 (+https://<site>/about)`. The dataset used a browser user agent. A transparent one is the right call for a public tool, and more sites will block it. The methodology page says so.
9. Stack versions: Next.js 15 App Router, React 19, TypeScript 5, Tailwind 4, Node 22+ runtime on Vercel.
