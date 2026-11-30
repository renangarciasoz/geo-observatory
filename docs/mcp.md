# The MCP tools

Two tools for coding agents and MCP clients, served by a local MCP server that ships with the site (`site/scripts/mcp-local.mjs`, no dependencies beyond the repository's own). They expose the same accessibility checks as the results page (`docs/accessibility.md`, ADR 0024): nothing here is a score, every result carries a tag (STANDARD or EXPERIMENT), a source and a date, and nothing is stored anywhere.

The remote MCP server (ADR 0018, reserved, older plan) is not built yet. When it is, it will serve the same two tools with one difference: the tree and the Act rules will always be static, labelled "from the HTML", because a server never opens a browser (ADR 0025).

## Tools

### `check_accessibility`

| Input | Type | Meaning |
| --- | --- | --- |
| `url` | string | The page to check, http or https. |
| `html` | string | Raw HTML instead of a URL, for a page that is not online or a draft. The Read rules and the well-known probes are skipped and say so. |
| `render` | boolean | Also open the page in Chromium on this machine: the browser People rules (axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA tags and target size on, focus visible, focus not obscured, reflow at 320 px), the Act and Declare rules on the DOM after JavaScript, the computed accessibility tree, and WebMCP after load. Slower; off by default. |

Returns text: the People counts and every rule that did not pass, with the elements affected and the fix; the Agents tally "Read n of 4 · Act n of 9 · Declare n of 5" with its label "Not proven to change agent success yet. See the benchmark.", then every Read, Act and Declare rule with its status, its basis ("from the HTML", "from the HTML after JavaScript" or "computed by a browser") and its evidence; the tree; the automation caveat with its two sources.

### `get_accessibility_tree`

| Input | Type | Meaning |
| --- | --- | --- |
| `url` | string | The page. |
| `mode` | `"static"` or `"computed"` | `static` (default) builds the tree from the HTML: approximate, no CSS, no script, labelled so. `computed` opens the page in Chromium here and returns Playwright's aria snapshot. The remote server will only ever answer `static`. |
| `interactive_only` | boolean | Only the controls an agent can act on. |

Returns text: the label, the counts of controls and of controls without a name, then one line per node the way Playwright and Claude print it, `- link "Pricing"`, with an unnamed control as `- button ""`.

## Setup

The static results come from a running checker. By default that is the production site; for a page on your machine, run the site locally and point the server at it, because the production checker refuses private addresses.

```bash
cd site \
  && npm install \
  && npx playwright install chromium \
  && npm run dev
```

Register the server in your client. Claude Code:

```bash
claude mcp add geo-observatory \
  --env BASE_URL=http://localhost:3000 \
  -- node /absolute/path/to/geo-observatory/site/scripts/mcp-local.mjs
```

Any client that speaks the MCP stdio transport works the same way: the command is `node site/scripts/mcp-local.mjs`, the environment carries `BASE_URL`.

## One example flow: check a page on localhost for agents, fix the unnamed buttons, re-check

Say the page under work is `http://localhost:3000/pricing` (the site itself, or any app served locally, as long as the checker runs locally too).

1. Ask the agent: "Check the pricing page on localhost for agents." It calls `check_accessibility` with `{ "url": "http://localhost:3000/pricing" }`. The answer's Agents part reads, for example:

   ```text
   AGENTS Read 4 of 4 · Act 7 of 9 · Declare 0 of 5
   Not proven to change agent success yet. See the benchmark.

   ACT
   fail         Every control has a role and a name [4.1.2] (2) html
       header > button:nth-of-type(1): - button ""  (no name in the tree)
       main > a:nth-of-type(3): - link ""  (no name in the tree)
       fix: Name the control with text, an image alternative, a label or an ARIA label.
   needs_review Icon-only controls say what they do [4.1.2, 2.4.4] (1) html
       header > button:nth-of-type(2): <button type="button" aria-label="menu_open">  (icon-only control named "menu_open")
   ```

2. The agent opens the two files, gives the first button `aria-label="Open the menu"`, puts the image's `alt` into the link, and renames the icon's label.

3. Ask: "Re-check it." Same call; the Act line moves to `Act 9 of 9` and the names rule reads "n controls in the tree, every one with a role and a name." For the real tree rather than the approximation, the agent can call `get_accessibility_tree` with `{ "url": "http://localhost:3000/pricing", "mode": "computed", "interactive_only": true }` and see the same controls as Playwright names them.

Nothing in that flow leaves the machine except the two requests to the local checker.

## Limits

- The static mode is an approximation (ADR 0025): no CSS display or visibility, no nodes added by script, no names from CSS content. The output says so on every call.
- `render` and `computed` open Chromium on this machine with Playwright. Every request the page makes to a private, loopback, link-local or metadata address is refused, the page itself included; the check is on the host name as written.
- WebMCP tools registered by script can only be listed when the page exposes a listing function; otherwise the result says the API object is present and points at Chrome DevTools.
- The Declare probes are six fixed paths; nothing they return is followed.
- The same command line tool is `npm run a11y -- <url> --render` (`site/scripts/a11y-check.mjs`), with exit code 1 on any failing rule, for CI.
