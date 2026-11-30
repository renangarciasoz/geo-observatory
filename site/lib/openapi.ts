/**
 * The OpenAPI description of the public check API, served at /openapi.json
 * (ADR 0027's Declare audit for API descriptions; the developers page in
 * Part 4 links it). It describes what the routes do today: no key, the rate
 * limits in lib/ratelimit.ts, nothing stored. Kept in one object so a test
 * can check it against the routes.
 */
import { PAGE_BUCKET, SITE_BUCKET, SITE_PAGE_BUCKET } from "./ratelimit";
import { absolute, REPO_URL, SITE_NAME } from "./siteMeta";

export const OPENAPI_VERSION = "3.1.0";

const industryEnum = ["all", "commerce", "finance", "healthcare", "local", "news", "technology"];

export function openapiDocument() {
  const perMinute = Math.round((PAGE_BUCKET.limit * 60_000) / PAGE_BUCKET.windowMs);
  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: `${SITE_NAME} check API`,
      version: "1.0.0",
      summary: "Check one public web page, or discover the pages of a site, the way the geo-observatory checker does.",
      description: [
        "Public, no key. Every response is computed from one fetch of the page and discarded: nothing about the page is stored (ADR 0005).",
        `Rate limits per client address: ${perMinute} page checks per minute, ${SITE_BUCKET.limit} site discoveries per ${SITE_BUCKET.windowMs / 60_000} minutes, ${SITE_PAGE_BUCKET.limit.toLocaleString("en-US")} page checks inside a site run per ${SITE_PAGE_BUCKET.windowMs / 60_000} minutes. A limited request answers 429 with a Retry-After header.`,
        "Private, loopback and link-local addresses are refused (400). Pages that block the checker answer 422. The readiness score is not a chance of being cited.",
      ].join(" "),
      license: { name: "Data under CC BY 4.0; see the repository for the code's license", url: `${REPO_URL}#license-and-attribution` },
      contact: { name: "geo-observatory", url: absolute("/about") },
    },
    servers: [{ url: absolute("/") }],
    paths: {
      "/api/check": {
        get: {
          operationId: "checkPage",
          summary: "Check one page by URL",
          parameters: [
            { name: "url", in: "query", required: true, schema: { type: "string", format: "uri" }, description: "The public http(s) page to check." },
            { name: "q", in: "query", required: false, schema: { type: "string", maxLength: 300 }, description: "A question the page should answer; adds the title match and the question type." },
            { name: "industry", in: "query", required: false, schema: { type: "string", enum: industryEnum }, description: "The comparison group; defaults to all industries." },
            { name: "fresh", in: "query", required: false, schema: { type: "string", enum: ["1"] }, description: "Ask the page's server for a fresh copy." },
          ],
          responses: {
            "200": { description: "The check result.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckResult" } } } },
            "400": { description: "Not a checkable URL (scheme, private address, port).", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "422": { description: "The page could not be checked: blocked, an error status, video, or unreachable.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "429": { description: "Rate limited; see Retry-After.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
          },
        },
        post: {
          operationId: "checkPageOrDraft",
          summary: "Check a page by URL, or a pasted draft",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    url: { type: "string", format: "uri", description: "A public page; or omit and send a draft." },
                    draft: { type: "string", maxLength: 3_000_000, description: "Pasted HTML or text, measured in memory, never stored." },
                    title: { type: "string", maxLength: 300 },
                    question: { type: "string", maxLength: 300 },
                    industry: { type: "string", enum: industryEnum },
                    fresh: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "The check result.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckResult" } } } },
            "400": { description: "Invalid body or URL.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "413": { description: "A draft over 3 MB.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "422": { description: "The page could not be checked.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "429": { description: "Rate limited; see Retry-After.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
          },
        },
      },
      "/api/site": {
        post: {
          operationId: "discoverSite",
          summary: "Discover the pages of a site",
          description: "Reads robots.txt, the sitemap (or the home page's links) and llms.txt once, and returns the same-site page URLs to check one by one with /api/check. It does not check the pages.",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["domain"], properties: { domain: { type: "string", description: "A host or a URL on it." } } } } } },
          responses: {
            "200": { description: "The site's pages.", content: { "application/json": { schema: { $ref: "#/components/schemas/SiteDiscovery" } } } },
            "400": { description: "Invalid body or domain.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "422": { description: "A video host, or the discovery failed.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
            "429": { description: "Rate limited; see Retry-After.", content: { "application/json": { schema: { $ref: "#/components/schemas/CheckFailure" } } } },
          },
        },
      },
    },
    components: {
      schemas: {
        CheckFailure: {
          type: "object",
          required: ["ok", "error"],
          properties: { ok: { const: false }, error: { type: "object", required: ["code", "message"], properties: { code: { type: "string" }, message: { type: "string" }, status: { type: "integer" } } } },
        },
        CheckResult: {
          type: "object",
          description: "The full result the results page renders. The shapes are in the repository's lib/checkTypes.ts; the fields below are the stable ones.",
          required: ["ok", "input", "fetch", "issues", "checklist", "score", "overall", "features", "comparison"],
          properties: {
            ok: { const: true },
            input: { type: "object", properties: { url: { type: "string" }, finalUrl: { type: "string" }, question: { type: "string" }, industry: { type: "string" } } },
            fetch: { type: "object", properties: { status: { type: "integer" }, elapsedMs: { type: "integer" }, bytes: { type: "integer" }, redirects: { type: "integer" }, title: { type: "string" } } },
            issues: { type: "array", description: "The seven blocker rules, found or not.", items: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, severity: { type: "string", enum: ["blocker", "warning"] }, found: { type: "boolean" }, evidence: { type: "string" }, fix: { type: "string" } } } },
            checklist: { type: "object", properties: { line: { type: "string" } } },
            score: { type: "object", description: "The AI answers category.", properties: { value: { type: "integer", minimum: 0, maximum: 100 }, gated: { type: "boolean" }, note: { type: "string" } } },
            overall: {
              type: "object",
              description: "The readiness score: the overall and its four categories, every audit with its evidence badge, weight and points. Not a chance of being cited.",
              properties: {
                value: { type: "integer", minimum: 0, maximum: 100 },
                perfect: { type: "boolean" },
                label: { type: "string" },
                categories: { type: "array", items: { type: "object", properties: { id: { type: "string", enum: ["ai", "crawl", "people", "agents"] }, label: { type: "string" }, weight: { type: "integer" }, score: { type: ["integer", "null"] }, gatedBy: { type: ["string", "null"] }, audits: { type: "array", items: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, evidence: { type: "string", enum: ["measured", "standard", "not_proven"] }, status: { type: "string" }, weight: { type: "number" }, max: { type: "number" }, earned: { type: "number" }, detail: { type: "string" }, fix: { type: "string" } } } } } } },
              },
            },
            features: { type: "object", description: "The measured page features: word count, formats, structure." },
            comparison: { type: "object", description: "The page against the top sources of its length band and industry." },
            a11y: { type: "object", description: "The People and Agents checks with their evidence." },
          },
        },
        SiteDiscovery: {
          type: "object",
          required: ["ok", "domain", "source", "pages"],
          properties: { ok: { const: true }, domain: { type: "string" }, source: { type: "string", enum: ["sitemap", "links", "none"] }, found: { type: "integer" }, pages: { type: "array", items: { type: "string" } }, skipped: { type: "integer" }, cap: { type: "integer" }, llmsTxt: { type: ["boolean", "null"] } },
        },
      },
    },
  };
}
