# 0024. Accessibility for people and for agents: two sections, outside the GEO score

## Status

Accepted, 2026-11-30. Amended the same day, phase 3: two more result statuses, the basis label on Agents results, and the probe list (points 3, 6 and 8).

## Context

The checker reports what the citation dataset measured: length, formats, structure, blockers. The owner asked for accessibility checks, for people (WCAG) and for AI agents that read and operate pages. The dataset measured nothing about accessibility, so none of these checks can be tagged PROVEN, none can carry a measured weight, and none can enter the readiness score without breaking the rule of ADR 0012 and ADR 0023 that every point traces to a measured effect.

Two things are true at the same time: WCAG is a published standard with testable criteria, and "agents do better on accessible pages" is a hypothesis nobody has measured here. The checker has to show the first without implying the second.

## Decision

1. **Two new result sections, "People" and "Agents", separate from the GEO blockers and the data-backed checks.** They have their own tabs on the results page (the first tab, "AI answers", is the GEO result; `#people` opens the second) and their own sections in the PDF, each with the "What this doesn't check" list. The site overview shows their counts in their own cards. The readiness score, the site score, the checklist line and the action points never read them. A test asserts that `score.ts` has no import from the accessibility modules.
2. **Every accessibility rule carries a tag, STANDARD or EXPERIMENT, with a source and a date.** STANDARD links the WCAG 2.2 success criterion, the ARIA specification or the vendor's page. EXPERIMENT says "not proven" in the UI. The full list, with evidence format, fix, severity and source, is `docs/accessibility.md`; the code mirrors it one rule per entry, and a test checks that every rule has a tag, a source URL and a date.
3. **Three severities: fail, needs review, advice.** "Needs review" is for heuristics and partial automation; "advice" is for documented best practice that WCAG does not fail a page for (axe-core's `best-practice` tag). Only "fail" counts against a tally. Two more statuses a result can have: "none found", for an EXPERIMENT rule that found nothing to report (no llms.txt, no declared action), which is never a failure; and "not checked", for a rule that could not run here (a browser rule on the server, a Read rule on a pasted draft, WebMCP tools registered by script without a browser). Neither counts as passed.
4. **No 0 to 100 accessibility score.** People results are counts per success criterion. Agents results are three tallies, "Read n of 4 · Act n of 9 · Declare n of 5", with no weights and the label "Not proven to change agent success yet. See the benchmark." Lighthouse's agentic browsing category uses a pass ratio for the same reason and is cited.
5. **The UI says what automation cannot do**, above every People result, with two sourced figures and their dates (Deque 2021, 57% of issues by volume, vendor-published; GOV.UK 2017, 29% of 143 barriers missed by every tool). A page passing every check is never called "accessible".
6. **Agents checks are split by how agents read pages.** Read (STANDARD, the GEO blockers reused plus the agent fetchers' user-agents), Act (STANDARD rules from WCAG and ARIA, read through the accessibility tree; the agent benefit is EXPERIMENT), Declare (EXPERIMENT only: WebMCP, llms.txt, markdown alternates, API and agent cards, JSON-LD actions). Every Agents result says what it was read from, "from the HTML", "from the HTML after JavaScript" or "computed by a browser", because the web checker works from an approximation of the tree (ADR 0025) and the command line tool from a real one. The Agents tab opens with the tree preview, since that is what the Act rules are about, with unnamed controls shown as `- button ""`.
7. **No overlays, no bypasses.** No check, fix or post recommends an accessibility overlay. The bot-wall check reports what a plain GET receives and points the fix at the vendors' verification mechanisms (signed requests, published IP lists), never at evading a wall or solving a CAPTCHA.
8. **Same privacy and safety rules.** Nothing from a checked page is stored server side (ADR 0005). Every new fetch goes through `safeFetch` with the SSRF rules, size caps and timeout of ADR 0010, same host only, inside the one page check the rate limit counts. The probes are a fixed list of six (`site/lib/a11y/probes.ts`): three MCP draft paths, the A2A agent card, `/openapi.json`, and the page's `.md` twin; the five host-level ones are cached in memory per host for ten minutes, so a site run of two thousand pages asks each host five times, not ten thousand. Nothing a probe returns is followed. The bot-wall rule makes no request of its own: it reads the one plain GET the checker already made, with our own user-agent, and never retries with another.
9. **Rendered checks run where a browser is available** (CLI and local MCP first), per ADR 0025.

## Consequences

- The results page grows two tabs and the PDF two sections. The score card is unchanged.
- The crawler list gains `Google-Agent` and `Claude-Agent` with their vendor pages and dates; the maintenance rule of ADR 0014 applies to them.
- `docs/accessibility.md` becomes the source of truth for the rules and must be updated when a source changes; the "checked" dates are part of the rule.
- The Agents tallies will stay "not proven" until the agent task benchmark (phase 5) measures them. If the benchmark finds no effect, the tally stays and the label changes to say what was found; a null result is a finding.
- Our own site must pass every STANDARD check in CI (phase 4), which means the home page, posts, methodology, glossary and the results page itself are checked by the same rules.
