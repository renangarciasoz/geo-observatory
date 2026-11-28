# 0014. Technical blockers and crawler list maintenance

## Status

Accepted

## Context

A page can match every top source in the data and still never be cited, because no AI system can read it: it answers 404, carries noindex, disallows the search crawlers in robots.txt, or ships its text only through JavaScript. These are facts, not findings from the dataset, and they belong in front of the data-backed checks, like the technical section of an SEO audit.

## Decision

Seven rules in `site/lib/blockers.ts`, always reported, each with found true or false, a severity, the exact evidence, and a fix:

| Rule | Severity | Evidence |
| --- | --- | --- |
| HTTP status and redirects | blocker for a non-2xx final status, warning for two or more hops | the status chain, e.g. `301 http://a → 200 https://a/` |
| noindex | blocker | the robots meta tag or the `X-Robots-Tag` header value |
| robots.txt rules for AI crawlers | blocker when a search or user crawler is disallowed, warning when only training or control tokens are | the `User-agent` group and the `Disallow` line with its line number, per crawler |
| canonical points elsewhere | warning | the canonical href |
| very little text in the server HTML | blocker | words in the server HTML, script tag count, HTML size |
| login wall or paywall marker | warning | `isAccessibleForFree: false` in JSON-LD, or a wall class name |
| missing title or h1 | warning | which one is missing |

Every rule points to something the reader can verify in their own browser or terminal. No rule carries a weight or an effect size.

robots.txt is parsed and matched in `site/lib/robots.ts` following RFC 9309 and Google's reference behaviour: the most specific user-agent group wins, the longest matching path wins, allow beats disallow on a tie, `*` and `$` are supported. A 404 means "no rules". A 5xx is reported as a warning, because many crawlers stop crawling while robots.txt errors.

### The crawler list

`site/lib/crawlers.ts` lists the user-agent tokens with vendor, purpose (search, user, training, control), the vendor's own description of what a disallow does, the source URL and the date checked. Severity follows purpose: disallowing a search or user crawler blocks citations, disallowing a training crawler does not.

Checked on 2026-11-28 against the vendor pages: OpenAI (OAI-SearchBot, ChatGPT-User, GPTBot), Perplexity (PerplexityBot, Perplexity-User), Google (Googlebot, which covers AI Overviews; Google-Extended, a control token that does not affect Search), Anthropic (Claude-SearchBot, Claude-User, ClaudeBot).

Maintenance rule: before each release, open every `source` URL in the list and confirm the tokens and their descriptions. Update `checked`. Vendors add and rename bots without notice, and a stale list produces false "allowed" verdicts, which is the dangerous direction. The list is small on purpose: only vendors behind the three platforms in the dataset, plus Anthropic.

### Where it runs

The route fetches the page, then robots.txt and llms.txt from the same host, with the same SSRF rules and size caps (`fetchText`, 512 KB). When the page itself fails with an HTTP error, the status rule is still returned with the error, so the user sees the chain. Drafts skip robots.txt and the status rule is set to pass.

## Consequences

- The results page starts with a "Blockers" block and the checklist line counts them, separate from the data-backed checks.
- Pages behind bot challenges are reported as blocked with status 403, as before.
- Each page check now makes up to three outbound requests (page, robots.txt, llms.txt). Site mode fetches the two files once per host.
- `tests/blockers.test.ts` runs every rule against fixture HTML and robots.txt; `tests/robots.test.ts` covers the parser.
