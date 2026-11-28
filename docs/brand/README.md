# Brand

## Logo: the orbit mark

Three concepts were drafted in this folder: `mark-orbit.svg` (a page with the three platforms circling it), `mark-lens.svg` (a magnifier with quote marks) and `mark-dome.svg` (an observatory dome). `logo-options.png` shows them in context.

Chosen: **orbit**. It says what the project does in one picture (AI engines circling a page), it carries the three platform colours that every chart on the site uses, and it works at favicon size because it is three dots and a rectangle. The lens reads as generic search, and the dome needs a caption to connect to pages or AI.

Refinements from the draft:

- The in-page version (`site/components/Logo.tsx`) has no background square. Page, ring and body lines use `currentColor`, so it follows light and dark themes; the heading line uses the accent token; the planets keep their platform colours.
- The favicon (`site/app/icon.svg`) keeps the dark rounded square so it reads on any browser tab colour.
- The Open Graph image (`site/app/opengraph-image.tsx`) uses the square mark, the headline and the three platform names with their dots.
- The wordmark is `geo·observatory` with the middle dot in the accent colour.

## Palette

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| bg | #faf7f2 | #161311 | page |
| surface | #ffffff | #211d1a | cards, composer |
| surface-2 | #f3ede4 | #2a2521 | chips, tags, code |
| border | #e6dfd4 | #38312b | 1 px lines |
| text | #1c1917 | #f3ede6 | body |
| muted | #6b6460 | #aaa39c | secondary text |
| accent | #c2410c | #fb923c | links, buttons (text on it: on-accent) |
| accent-strong | #ea580c | #fb923c | illustrations, decorative fills only |
| on-accent | #ffffff | #1c1917 | text on accent fills |
| ChatGPT | #10a37f | same | charts, chips |
| Google AI Overviews | #4285f4 | same | charts, chips |
| Perplexity | #20808d | same | charts, chips |

Contrast (WCAG 2.x ratios):

| Pair | Light | Dark |
| --- | --- | --- |
| text on bg | 16.4:1 | 15.9:1 |
| text on surface | 17.5:1 | 14.4:1 |
| muted on bg | 5.4:1 | 7.4:1 |
| muted on surface | 5.8:1 | 6.7:1 |
| accent on bg | 4.9:1 | 8.2:1 |
| ok / warn on bg | 4.7:1 / 4.7:1 | 10.6:1 / 11.1:1 |
| on-accent on accent | 5.2:1 (white on #c2410c) | 7.5:1 (ink on #fb923c) |

All text pairs pass AA at 4.5:1. `#ea580c` is not used behind body text: white on it is 3.6:1, so it stays decorative. The platform colours are never used for text; as chart marks they are at or above 3:1 against both surfaces.

The three platform colours were run through the dataviz palette validator: colourblind separation (deuteranopia ΔE 15.8 for the closest pair) and contrast against both surfaces pass. Perplexity's teal is low chroma, so every chart also names each series in a legend or a direct label.

## Type

- Display: Fraunces (Google Fonts, loaded through `next/font` so it is self-hosted at build time). Headings and the hero.
- Body and UI: Geist Sans. Numbers in tables and stats: Geist Mono with tabular figures.

## Illustrations

Inline SVG only, in `site/components/illustrations.tsx`. Strokes and fills use `currentColor` and the CSS tokens, so they adapt to the theme. Each is under 10 KB. No stock imagery.
