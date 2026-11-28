/**
 * robots.txt parsing and matching, following RFC 9309 and Google's reference
 * behaviour: groups of user-agent lines with allow/disallow rules, the most
 * specific group for a crawler wins (exact token, else the `*` group), the
 * longest matching path wins, allow beats disallow on a tie, `*` is a
 * wildcard and `$` anchors the end. Pure functions, no network.
 */

export interface RobotsGroup {
  agents: string[];
  rules: { type: "allow" | "disallow"; path: string; line: number; raw: string }[];
}

export interface RobotsFile {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export interface RobotsVerdict {
  agent: string;
  allowed: boolean;
  /** The user-agent token of the group that applied, or null when no group applied. */
  matchedAgent: string | null;
  /** The rule that decided, with its line number, or null when nothing matched. */
  rule: { raw: string; line: number } | null;
}

export function parseRobots(text: string): RobotsFile {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  const lines = text.split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) return;
    const colon = line.indexOf(":");
    if (colon === -1) return;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    const lineNo = index + 1;
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      return;
    }
    lastWasAgent = false;
    if (field === "sitemap") {
      sitemaps.push(value);
      return;
    }
    if ((field === "allow" || field === "disallow") && current) {
      current.rules.push({ type: field, path: value, line: lineNo, raw: rawLine.trim() });
    }
  });
  return { groups, sitemaps };
}

/** Builds a matcher for one robots.txt path pattern. */
function pathMatcher(pattern: string): (path: string) => boolean {
  if (pattern === "") return () => false;
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const escaped = body
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  const re = new RegExp(`^${escaped}${anchored ? "$" : ""}`);
  return (path: string) => re.test(path);
}

function groupFor(file: RobotsFile, agent: string): { group: RobotsGroup; token: string } | null {
  const needle = agent.toLowerCase();
  let best: { group: RobotsGroup; token: string } | null = null;
  for (const group of file.groups) {
    for (const token of group.agents) {
      if (token === "*") continue;
      // Exact token, or the crawler name starts with the token (e.g. "googlebot" matches "googlebot-news").
      if (token === needle || needle.startsWith(token)) {
        if (!best || token.length > best.token.length) best = { group, token };
      }
    }
  }
  if (best) return best;
  const star = file.groups.find((g) => g.agents.includes("*"));
  return star ? { group: star, token: "*" } : null;
}

/** Decides whether `agent` may fetch `path` (path plus query, as in the URL). */
export function isAllowed(file: RobotsFile, agent: string, path: string): RobotsVerdict {
  const found = groupFor(file, agent);
  if (!found) return { agent, allowed: true, matchedAgent: null, rule: null };
  let winner: RobotsGroup["rules"][number] | null = null;
  for (const rule of found.group.rules) {
    if (!pathMatcher(rule.path)(path)) continue;
    if (!winner) {
      winner = rule;
      continue;
    }
    if (rule.path.length > winner.path.length) winner = rule;
    else if (rule.path.length === winner.path.length && rule.type === "allow" && winner.type === "disallow") winner = rule;
  }
  if (!winner) return { agent, allowed: true, matchedAgent: found.token, rule: null };
  return { agent, allowed: winner.type === "allow", matchedAgent: found.token, rule: { raw: winner.raw, line: winner.line } };
}
