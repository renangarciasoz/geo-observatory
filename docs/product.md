# Product principles

Set by the owner on 2026-11-30. Every page, report and document on the public site follows them; a change that breaks one is wrong even if it is correct.

## 1. Public product, zero install

A visitor never sees a terminal command, a clone, npm, or "run the CLI". Everything the site can do, it does in the browser: the page check, the site run, the PDF, and, once Part 2 of the plan ships, the rendered checks. Until then a check that needs a browser says "Coming soon" and nothing else.

Commands live only in the repository documentation for contributors (`site/README.md`, `benchmark/README.md`, `docs/`). The reader-facing text, the reports and the PDF carry nothing code-like: no file names, no flags, no paths (the same rule as the posts, `docs/seo-geo.md`).

## 2. Like web.dev and PageSpeed Insights

Gauges first, a short list of what to fix, details on demand. The results page above the fold is the overall gauge, the four category gauges and the top fixes. Every other block opens on request. UI text is short: one line where one line will do. Long explanations live in the posts, the methodology and the glossary, reached through a small "Why?" or "Learn more" link, never inline.

## 3. Every audit carries an evidence badge

Measured (our data), Standard (WCAG, ARIA or vendor documentation) or Not proven. The badge and the weight next to it are how the site stays honest; long paragraphs are not. The weights are one public table on the methodology page, rendered from the code, with a reason for each; Not proven audits weigh less than measured ones and the table says so (ADR 0027).

## What this replaces

Before 2026-11-30 the site kept the accessibility checks outside the score (ADR 0024) and the rendered checks in a command line tool (ADR 0025), and explained itself in long paragraphs on every page. The plan in five parts: one global score with four categories (Part 1, ADR 0027); rendered checks hosted by the site (Part 2); our own site at 100 (Part 3); a developers page with a hosted MCP server and the public API (Part 4); less text and more cards on the home page and the reports (Part 5).

## How to apply

- Before adding a sentence to the UI, ask whether it belongs in a post, the methodology or the glossary with a link here.
- Before adding a number to the UI, ask what badge it carries and where its weight is listed.
- Before writing "run", "install", "clone" or a file name on a public page, stop: it belongs in the repository docs.
