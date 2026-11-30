# 0025. Rendering for accessibility checks: static rules on the server, a browser where it is free, measure before adding one to Vercel

## Status

Accepted, 2026-11-30. Same day, the owner confirmed: the web checker stays static, rendered checks live in the command line tool and later the MCP tools, and the server-side browser spike (step 3) goes to the backlog, not into this plan. Step 4 added the same day: the web checker ships an approximate accessibility tree, with its limits written here.

## Context

Half of the accessibility rules can be decided from the server HTML (language, title, headings, alt, names, labels, ids, viewport, tables, landmarks, ARIA validity, the Declare probes). The other half needs computed style or a live accessibility tree: contrast, target size, focus visibility, focus obscured, reflow, click listeners, hover-only menus, overlays at load, WebMCP tools registered by script, and the rendered tree that browser agents actually read.

The web checker runs as a Vercel function on the Node runtime with a 10 second fetch budget and no browser. Vercel's documented limits (checked 2026-11-30, [function limits](https://vercel.com/docs/functions/limitations)): 250 MB uncompressed bundle (larger functions are a beta), 2 GB memory on Hobby and 4 GB on Pro, 300 s default duration. A full Puppeteer Chromium is about 280 MB and does not fit; `@sparticuz/chromium` with `puppeteer-core` is about 50 MB and wants 1,600 MB of memory or more; cold starts are several seconds. A headless browser also widens the attack surface: the page under test can make the browser request any URL (images, scripts, iframes, redirects), so the SSRF rules of ADR 0010 must apply to every subresource request, not only the first one, and downloads, dialogs and navigation must be blocked.

The CLI and the local MCP server run on the user's machine, where Playwright's Chromium costs nothing on the server and the page never leaves the user's computer.

## Decision

1. **Static rules run everywhere.** They are pure functions over a parsed document (linkedom on the server, the browser's own DOM in rendered mode) in `site/lib/a11y/`, shared by the web checker, site mode, the CLI and the MCP tools. The web checker ships them in phase 2.
2. **Rendered rules run in the CLI and the local MCP tools first**, with Playwright Chromium and `@axe-core/playwright`: axe with the WCAG 2.0, 2.1 and 2.2 A and AA tags plus `target-size` enabled, our focus, obscured, reflow, listener and overlay tests, and the accessibility tree from Playwright's aria snapshot for `get_accessibility_tree`. The rendered page's subresource requests go through the same blocked-range check as the server (request interception, abort on a blocked address), with no cookies, no downloads, dialogs auto-dismissed, a 15 s navigation cap and a 30 s total cap. The web results page says "rendered checks: run the command line tool" with the command.
3. **A server-side browser is a measured spike, not a default.** Before any rendered rule ships in `/api/check`, build it behind a flag with `@sparticuz/chromium` and `puppeteer-core` (added to `serverExternalPackages`) and record here: bundle size after build, memory at peak, cold start, p50 and p95 duration for the home page and a post, cost per 1,000 checks on the current plan, and whether request interception applied the SSRF rules to every subrequest in a test page that embeds a private-address image and a redirect. The go/no-go line: bundle under 250 MB, p95 under 30 s with a 20 s hard cap, peak memory under the plan's limit with headroom, the SSRF test passing, and a rate limit of its own (3 rendered checks per address per minute) because each one costs seconds of compute. If any line fails, the web checker stays static and the ADR records the numbers and the decision.
4. **The web checker shows an approximate accessibility tree built from the markup** (`site/lib/a11y/tree.ts`), so the preview exists without a browser. It computes implicit roles from the HTML-AAM mapping, explicit roles when valid, and names by the accname order over attributes and text (`accname.ts`). It is labelled "Approximate, from the HTML. Run the command line check for the computed tree." Its limits, which a browser's tree does not have:
   - No CSS. `display: none` and `visibility: hidden` from stylesheets are not seen, so hidden menus and off-screen content appear in the preview; only the `hidden` attribute, `aria-hidden`, inline `display:none` and hidden inputs are dropped.
   - No script. Nodes added or changed after load (client-rendered apps, menus built on the fly, state set with `aria-expanded` by script) are missing or stale.
   - No names from CSS generated content (`::before` and `::after` text), no names from `<label>` associations made by script, no live `value` of fields.
   - No layout. Nothing about position, size, overlap or target size; the rendered rules cover those.
   - Tables, lists and plain text are not listed; headings, images, landmarks and controls are, since those are what agents filter for.
5. **No third-party browser service.** Sending the URL under test to a hosted browser vendor would hand the page to a third party, which ADR 0005 is meant to prevent.
6. **Site mode stays static** either way: a run can touch two thousand pages and a browser per page is not within budget.

## Consequences

- Phase 2 ships two levels of People results: static on the web, static plus rendered on the user's machine with `npm run a11y -- <url> --render` (`site/scripts/a11y-check.mjs`: the static results from the running checker, then axe-core and our focus, obscured and reflow tests in Playwright's Chromium). The UI labels which rules ran so a reader never mistakes a static pass for a full pass, and lists the rendered rules under "Needs a browser" with the command.
- The script blocks every request whose host is a private, loopback, link-local or metadata address, the page included; the check is on the host name as written, since the tool runs on the user's own machine against a URL they typed. The CLI package (older plan, phases 3 to 6) inherits the same runner with a `--render` flag off by default, and the MCP tools a `render` parameter with the same default.
- The server-browser spike is a backlog item ("Server-side browser for rendered checks: the measured spike") with the go/no-go lines above. Until it runs, nothing rendered happens on Vercel.
