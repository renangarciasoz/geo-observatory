# 0019. Layout grid and card system

## Status

Accepted

## Context

Every page was capped at 720 or 1,040 px and centred, so a desktop screen showed a narrow column with empty margins on both sides, and each page drew its own cards with slightly different radius, padding and hover. Charts, stat rows and side rails had no room, and the results page stacked a long list of sections with nothing to hold the summary in view.

## Decision

### Layout tokens

One `Container` (`site/components/layout/Container.tsx`) with three widths:

| Width | Max | Use |
| --- | --- | --- |
| content | 68ch | prose only: methodology, about, the article column of a post |
| wide | 1280 px | the default: home, results, site mode, posts with rails |
| full | none | reserved |

A 12-column `Grid` from 1024 px up (one column below). The side gutter is 16 px, 24 px from 640 px up, at every width.

### Post layout

`site/components/PostLayout.tsx`, from 1024 px: a sticky table of contents in 2 columns, the article in 7, and a sticky right rail in 3 with the key numbers (three `StatCard`s), a "Check your page" card and related posts. Below 1024 px: one column, the table of contents in a disclosure, the key numbers after the caveat. The key numbers come from `site/lib/keyNumbers.ts`, which reads the public JSON files; no number is typed into the post.

### Results page

Two columns from 1024 px: a sticky left column (4) with the title, the checklist line, the buttons, the closest page type and jump links; the right column (8) with warnings, blockers, checks, not proven, before and after, comparison, formats and the rest. One column below.

### Card system

`site/components/cards/`, one anatomy for every card: eyebrow, title, body, optional footer. Shared tokens in `globals.css`: `--card-radius` (18 px), `--card-pad` (20 px, 24 px from 640 px), `--card-pad-tight`, one border, one hover (2 px lift, accent border, shadow) and one focus ring. Tone changes the border only.

| Card | Use |
| --- | --- |
| `StatCard` | big number, label, n, optional delta, source file |
| `PostCard` | illustration, tags, title, one-line takeaway, reading time |
| `ActionCard` | a failing data-backed check: change, current to target, effect with CI and n, finding link |
| `IssueCard` | a blocker rule: severity, evidence, fix |
| `InfoCard` | eyebrow, title, body (how-it-works steps) |
| `Callout` | variants neutral, caveat, warn, outside (dashed), not-proven (dashed) |
| `ChartCard` | title that states the finding, subtitle, chart, source line, table toggle |

The dashed variants are the two boxes that must never be mistaken for our own numbers: "Outside this dataset" and "Not proven by this data".

Every ad-hoc card on the site was replaced. `components/ui.tsx` keeps `Chip` and `Button` and re-exports the rest for older imports.

### /design

`site/app/design/page.tsx` (noindex) renders every colour token, type style and card with sample data, side by side in a forced light and a forced dark panel (`.theme-light` and `.theme-dark` in `globals.css` carry the same values as the root blocks). It is the place to look before adding a component.

## Consequences

- Pages use the width: posts get a rail and a table of contents, results keep the summary in view while scrolling.
- A new card is a composition of the base pieces, not a new border radius.
- Screenshots are taken at 375, 1280 and 1600 px in both themes (`site/scripts/screenshots.mjs`).
- `.theme-light` and `.theme-dark` duplicate the token values; when a token changes, all three blocks change.
