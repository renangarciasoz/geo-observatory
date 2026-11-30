/**
 * The llms.txt file (docs/seo-geo.md, an EXPERIMENT: Google states it has
 * no effect on Search; Lighthouse marks a missing one "not applicable"). The
 * shape is llmstxt.org's: an H1, a blockquote summary, H2 sections with
 * link lists. Every link points at a markdown twin of the page, served by
 * the markdown route. Pure function, so a test can check the shape.
 */
import { DATA_FILES, dataFileUrl } from "./dataFiles";
import type { PostMeta } from "./posts";
import { STATIC_ROUTES } from "./routes";
import { absolute, markdownPath, SITE_DESCRIPTION, SITE_NAME } from "./siteMeta";

const PAGE_LINES: Record<string, string> = {
  "/": "The home page: the checker, the dataset's headline numbers and the findings in brief",
  "/posts": "Every post, findings and explainers",
  "/methodology": "How influence is measured, how the checker measures a page, how the score is built, the limits",
  "/about": "Who runs the project and why",
  "/glossary": "Short definitions of every term the posts and the checker use",
  "/benchmark": "The agent task benchmark: what the agent does on a site and how to opt out",
  "/site": "Check every page of a site",
};

export function llmsIndex(posts: PostMeta[]): string {
  const findings = posts.filter((p) => p.kind === "finding");
  const explainers = posts.filter((p) => p.kind === "explainer");
  const line = (p: PostMeta) => `- [${p.title}](${absolute(markdownPath(`/posts/${p.slug}`))}): ${p.takeaway}`;
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Every page below has a markdown version at the linked address; the HTML page is the same address without the extension. Numbers come from a public dataset of AI citations; the methodology says what they can and cannot say. The readiness score is not a chance of being cited.",
    "",
    "## Findings",
    "",
    ...findings.map(line),
    "",
    "## Explainers",
    "",
    ...explainers.map(line),
    "",
    "## Pages",
    "",
    ...STATIC_ROUTES.map((r) => `- [${r.path === "/" ? "Home" : r.path.slice(1)[0].toUpperCase() + r.path.slice(2)}](${absolute(markdownPath(r.path))}): ${PAGE_LINES[r.path] ?? ""}`),
    "",
    "## Data",
    "",
    ...DATA_FILES.map((f) => `- [${f.name}.json](${absolute(dataFileUrl(f.name))}): ${f.what}`),
    "",
    "## Optional",
    "",
    `- [OpenAPI description of the check API](${absolute("/openapi.json")}): the public endpoints, their parameters and limits`,
    `- [Full text of every post](${absolute("/llms-full.txt")}): the markdown versions, one after another`,
    "",
  ].join("\n");
}
