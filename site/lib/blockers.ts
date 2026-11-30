/**
 * Technical blockers (ADR 0014): facts that stop an AI system from reading
 * the page, like an SEO audit. Every rule points to verifiable evidence (a
 * status code, a header, a tag, a robots.txt line). No effects, no weights.
 *
 * Seven rules, always reported, each with found true or false, so the
 * checklist can say "Blockers: n of 7 found". Pure functions over already
 * fetched material; the route does the fetching.
 */
import { CRAWLERS, type Crawler } from "./crawlers";
import { tokenize } from "./features";
import { isAllowed, parseRobots } from "./robots";
import type { Hop } from "./safeFetch";

export type Severity = "blocker" | "warning";

export type BlockerId = "http" | "noindex" | "robots_ai" | "canonical" | "thin_html" | "paywall" | "title_h1";

export interface Issue {
  id: BlockerId;
  title: string;
  severity: Severity;
  found: boolean;
  /** The fact the verdict rests on. Empty when not found. */
  evidence: string;
  /** How to fix it, or how it was checked when nothing was found. */
  fix: string;
}

export interface BlockerInput {
  /** The URL that was requested. */
  url: string;
  finalUrl: string;
  status: number;
  hops: Hop[];
  xRobotsTag: string | null;
  /** The raw server HTML. */
  html: string;
  /** Parsed from the raw HTML by the caller (linkedom), so this module stays DOM-library agnostic. */
  doc: {
    metaRobots: string[];
    canonical: string | null;
    title: string | null;
    h1Count: number;
    scriptCount: number;
    jsonLd: string[];
    /** class and id attribute values, lower case, for the paywall markers. */
    classAndIds: string;
    bodyText: string;
  };
  /** robots.txt body, or null when it could not be fetched; status 404 means none. */
  robots: { status: number; text: string } | null;
}

export const BLOCKER_RULES: { id: BlockerId; title: string; severity: Severity; what: string }[] = [
  { id: "http", title: "HTTP status and redirects", severity: "blocker", what: "The final status must be 200 to 299, and the redirect chain short." },
  { id: "noindex", title: "noindex", severity: "blocker", what: "A robots meta tag or X-Robots-Tag header with noindex keeps the page out of every index." },
  { id: "robots_ai", title: "robots.txt rules for AI crawlers", severity: "blocker", what: "A Disallow that matches a search or user crawler keeps the page out of that product's answers." },
  { id: "canonical", title: "Canonical points elsewhere", severity: "warning", what: "Engines credit the canonical URL, not this one." },
  { id: "thin_html", title: "Very little text in the server HTML", severity: "blocker", what: "Plain crawlers do not run JavaScript. What they get is what the dataset measured." },
  { id: "paywall", title: "Login wall or paywall marker", severity: "warning", what: "Markup that declares the content locked, or a visible wall." },
  { id: "title_h1", title: "Missing title or h1", severity: "warning", what: "The title is what the dataset matched against the question." },
];

function normaliseUrl(u: string): string {
  try {
    const url = new URL(u);
    url.hash = "";
    for (const key of Array.from(url.searchParams.keys())) if (key.startsWith("utm_")) url.searchParams.delete(key);
    let s = url.toString().replace(/^http:\/\//, "https://");
    if (s.endsWith("/")) s = s.slice(0, -1);
    return s.toLowerCase();
  } catch {
    return u;
  }
}

const PAYWALL_MARKERS = ["paywall", "subscribe-wall", "subscriber-only", "login-wall", "signin-wall", "regwall", "meter-wall", "piano-template", "tp-modal"];

function rule(id: BlockerId) {
  return BLOCKER_RULES.find((r) => r.id === id)!;
}

/** Rule 1 on its own, so a failed fetch (404, 503) can still report it. */
export function httpIssue(status: number, hops: Hop[], finalUrl: string): Issue {
  const chain = [...hops.map((h) => `${h.status} ${h.url}`), `${status} ${finalUrl}`].join(" → ");
  const bad = status < 200 || status >= 300;
  const long = hops.length >= 2;
  return {
    ...rule("http"),
    severity: bad ? "blocker" : "warning",
    found: bad || long,
    evidence: bad || long ? chain : "",
    fix: bad
      ? "Make the final URL answer 200. Crawlers do not retry errors."
      : long
        ? "Link straight to the final URL and keep redirects to one hop, so crawlers with a hop limit still arrive."
        : `Final status ${status}${hops.length ? `, ${hops.length} redirect` : ", no redirects"}.`,
  };
}

export function runBlockers(input: BlockerInput): Issue[] {
  const issues: Issue[] = [];

  // 1. HTTP status and redirects.
  issues.push(httpIssue(input.status, input.hops, input.finalUrl));

  // 2. noindex.
  {
    const metaHit = input.doc.metaRobots.find((v) => /\bnoindex\b|\bnone\b/i.test(v));
    const headerHit = input.xRobotsTag && /\bnoindex\b|\bnone\b/i.test(input.xRobotsTag) ? input.xRobotsTag : null;
    const found = Boolean(metaHit || headerHit);
    issues.push({
      ...rule("noindex"),
      found,
      evidence: metaHit ? `<meta name="robots" content="${metaHit}">` : headerHit ? `X-Robots-Tag: ${headerHit}` : "",
      fix: found ? "Remove noindex from the meta tag or the X-Robots-Tag header if this page should be found." : "No noindex in the robots meta tag or the X-Robots-Tag header.",
    });
  }

  // 3. robots.txt for AI crawlers.
  {
    let found = false;
    let evidence = "";
    let fix = "";
    let severity: Severity = "blocker";
    if (!input.robots) {
      fix = "robots.txt could not be fetched, so crawler rules were not checked.";
    } else if (input.robots.status === 404 || input.robots.status === 410) {
      fix = "No robots.txt (404): every crawler is allowed.";
    } else if (input.robots.status >= 400) {
      fix = `robots.txt answered ${input.robots.status}. Many crawlers treat a server error as "do not crawl" until it recovers.`;
      found = input.robots.status >= 500;
      severity = "warning";
      evidence = found ? `GET /robots.txt → ${input.robots.status}` : "";
    } else {
      const file = parseRobots(input.robots.text);
      let path = "/";
      try {
        const u = new URL(input.finalUrl);
        path = u.pathname + u.search;
      } catch {
        // keep "/"
      }
      const blocked: { crawler: Crawler; line: string }[] = [];
      for (const crawler of CRAWLERS) {
        const verdict = isAllowed(file, crawler.token, path);
        if (!verdict.allowed && verdict.rule) {
          blocked.push({ crawler, line: `User-agent: ${verdict.matchedAgent}, line ${verdict.rule.line}: ${verdict.rule.raw}` });
        }
      }
      const hard = blocked.filter((b) => b.crawler.purpose === "search" || b.crawler.purpose === "user");
      const soft = blocked.filter((b) => b.crawler.purpose === "training" || b.crawler.purpose === "control" || b.crawler.purpose === "agent");
      found = blocked.length > 0;
      severity = hard.length ? "blocker" : "warning";
      evidence = blocked.map((b) => `${b.crawler.token} (${b.crawler.vendor}, ${b.crawler.purpose}): ${b.line}`).join("\n");
      fix = hard.length
        ? `Blocked for ${hard.map((b) => b.crawler.token).join(", ")}, which feed answers. Allow them in robots.txt if this page should be cited. ${soft.length ? `Also blocked for ${soft.map((b) => b.crawler.token).join(", ")}, which only affects training.` : ""}`.trim()
        : soft.length
          ? `Blocked only for ${soft.map((b) => b.crawler.token).join(", ")}: this affects model training or agents acting for a user, not whether the page is cited.`
          : `robots.txt allows all ${CRAWLERS.length} known AI crawlers for this path.`;
    }
    issues.push({ ...rule("robots_ai"), severity, found, evidence, fix });
  }

  // 4. Canonical elsewhere.
  {
    const canonical = input.doc.canonical;
    let found = false;
    let evidence = "";
    if (canonical) {
      let resolved = canonical;
      try {
        resolved = new URL(canonical, input.finalUrl).toString();
      } catch {
        // keep as is
      }
      found = normaliseUrl(resolved) !== normaliseUrl(input.finalUrl);
      // Both URLs, so a host mismatch (www against the bare domain, a preview host) is visible at a glance.
      evidence = found ? `<link rel="canonical" href="${resolved}"> on the page served at ${input.finalUrl}` : "";
    }
    issues.push({
      ...rule("canonical"),
      found,
      evidence,
      fix: found
        ? "If this URL is the one you want cited, point the canonical at itself: same host (www or not), same scheme, same path. If the site redirects to another host, the canonical must name that host. Otherwise check the canonical page instead."
        : canonical
          ? "The canonical points at this page."
          : "No canonical tag (fine: the URL stands for itself).",
    });
  }

  // 5. Thin server HTML.
  {
    const words = tokenize(input.doc.bodyText).length;
    const heavy = input.html.length > 100_000 || input.doc.scriptCount > 20;
    const found = words < 50 && heavy;
    issues.push({
      ...rule("thin_html"),
      found,
      evidence: found ? `${words} words of text in the server HTML, ${input.doc.scriptCount} script tags, ${Math.round(input.html.length / 1024)} KB of HTML` : "",
      fix: found
        ? "Render the main content on the server (SSR or static HTML) so it is in the first response."
        : `${words.toLocaleString("en-US")} words in the server HTML.`,
    });
  }

  // 6. Paywall or login wall.
  {
    const ldLocked = input.doc.jsonLd.some((j) => /"isAccessibleForFree"\s*:\s*(false|"false")/i.test(j));
    const marker = PAYWALL_MARKERS.find((m) => input.doc.classAndIds.includes(m));
    const found = ldLocked || Boolean(marker);
    issues.push({
      ...rule("paywall"),
      found,
      evidence: ldLocked ? 'JSON-LD: "isAccessibleForFree": false' : marker ? `Element class or id contains "${marker}"` : "",
      fix: found
        ? "Crawlers get the locked version. If the page should be cited, serve the full text to crawlers or mark only the locked part with isAccessibleForFree."
        : "No paywall markup or wall markers found.",
    });
  }

  // 7. Title and h1.
  {
    const noTitle = !input.doc.title || !input.doc.title.trim();
    const noH1 = input.doc.h1Count === 0;
    const found = noTitle || noH1;
    issues.push({
      ...rule("title_h1"),
      found,
      evidence: [noTitle ? "<title> missing or empty" : "", noH1 ? "no <h1>" : ""].filter(Boolean).join("; "),
      fix: found ? "Give the page a title and one h1 that say what the page answers." : `Title: "${input.doc.title!.trim().slice(0, 80)}", ${input.doc.h1Count} h1.`,
    });
  }

  return issues;
}

export function countBlockers(issues: Issue[]): { found: number; total: number; blockers: number; warnings: number } {
  const found = issues.filter((i) => i.found);
  return {
    found: found.length,
    total: issues.length,
    blockers: found.filter((i) => i.severity === "blocker").length,
    warnings: found.filter((i) => i.severity === "warning").length,
  };
}
