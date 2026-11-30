# Our own site against its own score

Part 3 of the product direction (`docs/product.md`, 2026-11-30): every page of this site is meant to score 100 overall, or to carry a documented reason per audit that does not pass. This file is that list. The numbers come from `npm run self-check -- https://www.geo-observatory.com` on a deployed copy (the checker refuses private addresses, so a local copy needs `ALLOW_LOCAL_TARGETS=1` and a localhost address); the owner runs it after each deploy and pastes the table here with the date.

## What changed on 2026-11-30 to get there

| Audit | What was wrong | What changed | How it works now |
| --- | --- | --- | --- |
| AI answers, length (the two explainer pairs) | Four explainers of 1,038 to 1,188 words, three without a comparison: short of the plateau band, so every one failed the length audit and three failed the comparison audit. | Merged into two: "How AI agents read your site" absorbed "Accessibility for people is accessibility for agents", and "Declaring what your site can do" absorbed "What our checker can't tell you". Each gained two comparison tables with the dataset's own words (a fetcher compared with a browser agent, a static tree compared with a computed one; WebMCP compared with MCP and llms.txt, before and after on this site). The two retired addresses redirect permanently and are in the legacy list. No sentence was added for length; a test fails an explainer under 2,000 words or without a comparison, and a second test still forbids dataset numbers in them. | Two explainers of about 2,700 words each, scored like any content page. |
| Agents, Declare: llms.txt | None served. | `/llms.txt`, generated from the same post and page lists as the sitemap; `/llms-full.txt` with every post's markdown. | The file has the shape the checker's own rule accepts (a test runs that rule on it). An experiment: Google states it has no effect on Search. |
| Agents, Declare: markdown version | None served, no link relation. | Every indexable page declares `rel="alternate" type="text/markdown"` and answers at its path plus `.md` (`/index.md` for the home page): the page's own HTML fetched from the deployment and converted (`site/lib/markdown.ts`), nothing stored. | The twin carries the same numbers, tables and sources as the page; a test covers the converter. |
| Agents, Declare: API or agent description | Nothing at the well-known paths. | `/openapi.json` describing the two public routes, their parameters, statuses and rate limits, no key (`site/lib/openapi.ts`). No MCP server card yet: the site runs no public MCP server yet, and a card must not describe what is not there (Part 4). | The checker finds one description. |
| Agents, Declare: structured data action | No `potentialAction` anywhere. | A `CheckAction` with the checker's URL template on the home page's WebSite node, every post's Article node and a WebPage node on every other indexable page. A schema.org fact only: Google stopped reading actions in 2024 and no agent is known to execute this one; labelled so in the ledger and in the explainer. | The validator refuses a target off this site. |
| Agents, Declare: WebMCP | Only the script-registered tool, which the static checker cannot verify ("needs review"). | The check form carries the declarative attributes (a tool name, a description, a description per field) from Chrome's draft; the imperative tool stays. | The static checker sees one declarative tool on every page with the form. Pages without the form keep "needs review" for the script tool, which is listed, not scored. |

## Expected result per page, and the documented reasons

Until the owner pastes the self-check table, this is the expectation from the rules, page by page. "Not scored" audits (needs review, advice, coming soon) cost nothing.

| Page | AI answers | Crawl & index | People | Agents | Expected overall |
| --- | --- | --- | --- | --- | --- |
| Home, methodology, the twelve findings, the two explainers | 100: past the plateau, a definition, a comparison | 100 | 100 on the static rules; the rendered rules are coming soon (not scored) | 100 once the Declare audits pass as above; the WebMCP audit on pages without the form is "needs review", not scored | 100 |
| Posts index, about, glossary, benchmark, site check | Not applicable (utility pages) | 100 | 100 | 100 | 100 over the three categories |
| Results pages, the printable report, the design page | Not in the self-check: noindex, not pages of ours to score | | | | |

Reasons an audit may still not pass on a given deploy, each to be confirmed against the pasted table:

- **A People rule on a page with a new component.** The dogfooding job fails on any STANDARD failure, so a deploy that reaches production has none; a "needs review" row (autocomplete, password paste) is listed, not scored.
- **The structured data action on a page without a page node.** Every indexable page has one after this round; a page added later without `webPage()` or `article()` fails the Declare audit for one point. The canonical test and the no-JS check do not catch that; the self-check does.
- **The markdown twin on a page not in the route list.** The twin route serves only the static routes and the posts; a page added without a route entry answers 404 at its `.md` and fails the markdown audit. Adding the route entry fixes it.

## Self-check runs

| Date | Deploy | Site score | Pages under 100 | Notes |
| --- | --- | --- | --- | --- |
| to run | | | | The owner pastes `npm run self-check` here after the first deploy of this round. |
