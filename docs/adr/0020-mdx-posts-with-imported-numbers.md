# 0020. MDX posts with every number imported from data

## Status

Accepted

## Context

The five findings were TypeScript objects with prose in them and numbers typed by hand from the R output. Twelve posts of 1,200 words each cannot be maintained that way: a refresh of the dataset would leave stale numbers in the text, and nobody would notice. Posts also need charts, boxes for outside claims and examples, and a table of contents, which belongs in a document format, not a component.

## Decision

- Posts are MDX files in `site/content/posts/`, one per post, compiled with `@mdx-js/mdx` (`evaluate`, in `site/lib/mdx.tsx`) in a server component at `/posts/[slug]`. The first version used `next-mdx-remote`; it was dropped on 2026-11-28 because the project is archived, Vercel blocks deploys on its 5.x (CVE-2026-0969), and 6.x strips JSX expressions such as `mul={100}` unless its guard is turned off. `evaluate` runs only on our own committed files, never on visitor input. Frontmatter: title, question, takeaway, tags, platforms, updated, order, the data files used, and sources with an access date.
- No number is typed into a post. Prose uses `<Val f="file" p="path" />`, `<CI>` (a point estimate with its 95% CI) and `<Pct>`; charts are referenced by id (`<Chart id="..." />`) and built from the same files. `site/lib/data.ts` holds every public JSON and a path accessor (`groups[question_type=why&platform=all].median_influence_pct`). A path that does not resolve fails the build.
- A check script (`tests/posts.test.ts`) resolves every path in every post and in `keyNumbers.ts` against the data, and flags digit-plus-unit patterns in prose outside components, so a hand-typed number is caught before it ships.
- External claims go in `<Outside>` (the dashed "Outside this dataset" callout) with the source and access date in frontmatter, and are never mixed with our numbers. Invented illustrations go in `<Example>` with the label "An example, not a real page".
- Each post follows the same sections: the question, the short answer, the data (two to four charts), an example, what to do, what we can't say, outside this dataset, methods, related. Null results are stated as such.
- The old finding URLs redirect permanently to `/posts/<slug>` (`next.config.ts`). The `/posts` index filters by tag and platform through the URL.
- Key numbers for the right rail come from `site/lib/keyNumbers.ts`, which reads the same files.

## Consequences

- A dataset refresh means re-running the research script; the posts pick up the new numbers and the checks confirm every path still resolves.
- Writing a post takes longer: every figure is a lookup, not a word. That is the point.
- `@mdx-js/mdx` and `gray-matter` are two more dependencies. MDX is compiled at build time; no MDX runtime ships to the browser. `tests/posts.test.ts` compiles every post the same way the page does.
- The spot illustrations are per slug; a new post needs one or it gets the generic page spot.
