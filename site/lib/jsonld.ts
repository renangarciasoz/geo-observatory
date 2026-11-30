/**
 * JSON-LD builders and a validator (docs/seo-geo.md, ADR 0022).
 *
 * Every builder follows the property lists in Google's structured data
 * documentation as read on 2026-11-28 (links in docs/seo-geo.md). validate()
 * encodes the required properties from those pages so tests/jsonld.test.ts
 * fails when a builder drifts. No FAQPage: Google removed the FAQ rich
 * result in May 2026 and its documentation in June 2026.
 */
import { benchmarks } from "./benchmarks";
import { DATA_FILES, dataFileUrl, VARIABLES_MEASURED } from "./dataFiles";
import type { PostMeta } from "./posts";
import { absolute, AUTHOR, DATA_LICENSE_URL, DATA_URL, PAPER_URL, SITE_DESCRIPTION, SITE_NAME } from "./siteMeta";

export type JsonLd = Record<string, unknown>;

const CONTEXT = "https://schema.org";

export function person(): JsonLd {
  return { "@type": "Person", name: AUTHOR.name, url: absolute(AUTHOR.path), sameAs: AUTHOR.sameAs };
}

/**
 * The checker as a declared action (ADR 0027's Declare audit): a schema.org
 * fact only. schema.org defines potentialAction on any Thing; Google stopped
 * reading the search action in 2024 and no agent is known to execute this
 * one. It says what the site can do, in the vocabulary that exists for it.
 */
export function checkAction(): JsonLd {
  return {
    "@type": "CheckAction",
    name: "Check a page with geo-observatory",
    description: "Checks a public web page against what AI answers relied on: blockers, measured features, the readiness score, and accessibility for people and agents. Read-only; nothing is stored.",
    target: { "@type": "EntryPoint", urlTemplate: absolute("/check?url={url}"), httpMethod: "GET", actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] },
    "object-input": "required name=url",
  };
}

/** On the home page: the site and who runs it. */
export function website(): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    name: SITE_NAME,
    url: absolute("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "en",
    author: person(),
    potentialAction: checkAction(),
  };
}

/** On a static page that is neither an article nor the home page: the page, the site it belongs to, and the checker as its action. */
export function webPage(name: string, path: string): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "WebPage",
    name,
    url: absolute(path),
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absolute("/") },
    potentialAction: checkAction(),
  };
}

/** On a post: Article with the dates and the author, as Google recommends. */
export function article(post: PostMeta): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "Article",
    headline: post.title,
    description: post.takeaway,
    url: absolute(`/posts/${post.slug}`),
    image: [absolute(`/posts/${post.slug}/opengraph-image`)],
    datePublished: post.published,
    dateModified: post.updated,
    author: [person()],
    inLanguage: "en",
    keywords: post.tags.join(", "),
    isBasedOn: DATA_URL,
    license: DATA_LICENSE_URL,
    potentialAction: checkAction(),
  };
}

export interface Crumb {
  name: string;
  /** Omit on the last crumb: Google uses the page URL. */
  path?: string;
}

export function breadcrumbs(items: Crumb[]): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      ...(c.path ? { item: absolute(c.path) } : {}),
    })),
  };
}

/** On the methodology page: the aggregates this site publishes, based on GEO Citation Lab. */
export function dataset(): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "Dataset",
    name: "geo-observatory aggregates of the GEO Citation Lab AI citation dataset",
    description:
      "Aggregates only (medians, quartiles, rates, bootstrap confidence intervals and model coefficients) computed from GEO Citation Lab's dataset of pages cited by ChatGPT, Google AI Overviews and Perplexity. No rows, URLs or page text.",
    url: absolute("/methodology#data"),
    isBasedOn: DATA_URL,
    citation: PAPER_URL,
    license: DATA_LICENSE_URL,
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: "GEO Citation Lab", url: DATA_URL },
    publisher: person(),
    dateModified: benchmarks.generated_at,
    temporalCoverage: "2026",
    inLanguage: "en",
    keywords: ["generative engine optimization", "AI citations", "ChatGPT", "Google AI Overviews", "Perplexity", "SEO"],
    variableMeasured: VARIABLES_MEASURED,
    distribution: DATA_FILES.map((f) => ({
      "@type": "DataDownload",
      name: `${f.name}.json`,
      description: f.what,
      encodingFormat: "application/json",
      contentUrl: absolute(dataFileUrl(f.name)),
    })),
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
const isUrl = (v: unknown) => typeof v === "string" && /^https?:\/\//.test(v);
const isText = (v: unknown) => typeof v === "string" && v.trim().length > 0;

/**
 * Errors against the required properties in Google's documentation (read
 * 2026-11-28). Recommended properties are checked for shape only when present.
 */
export function validate(doc: JsonLd): string[] {
  const errors: string[] = [];
  if (doc["@context"] !== CONTEXT) errors.push("@context must be https://schema.org");
  const type = doc["@type"];
  const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

  switch (type) {
    case "Article": {
      if (!isText(doc.headline)) errors.push("Article.headline required");
      for (const key of ["datePublished", "dateModified"]) {
        const v = doc[key];
        if (v !== undefined && !(typeof v === "string" && ISO_DATE.test(v))) errors.push(`Article.${key} must be ISO 8601`);
      }
      for (const a of asArray(doc.author as JsonLd | JsonLd[] | undefined)) {
        if (a["@type"] !== "Person" && a["@type"] !== "Organization") errors.push("Article.author must be Person or Organization");
        if (!isText(a.name)) errors.push("Article.author.name required");
        if (a.url !== undefined && !isUrl(a.url)) errors.push("Article.author.url must be a URL");
      }
      for (const img of asArray(doc.image as string | string[] | undefined)) if (!isUrl(img)) errors.push("Article.image must be URLs");
      break;
    }
    case "BreadcrumbList": {
      const items = asArray(doc.itemListElement as JsonLd[] | undefined);
      if (items.length < 2) errors.push("BreadcrumbList needs at least two ListItems");
      items.forEach((it, i) => {
        if (it["@type"] !== "ListItem") errors.push(`ListItem ${i + 1}: @type`);
        if (it.position !== i + 1) errors.push(`ListItem ${i + 1}: position must be ${i + 1}`);
        if (!isText(it.name)) errors.push(`ListItem ${i + 1}: name required`);
        if (i < items.length - 1 && !isUrl(it.item)) errors.push(`ListItem ${i + 1}: item URL required except on the last`);
      });
      break;
    }
    case "Dataset": {
      if (!isText(doc.name)) errors.push("Dataset.name required");
      if (!isText(doc.description)) errors.push("Dataset.description required");
      if ((doc.description as string | undefined)?.length ?? 0) {
        if ((doc.description as string).length > 5000) errors.push("Dataset.description over 5,000 characters");
      }
      if (doc.license !== undefined && !isUrl(doc.license)) errors.push("Dataset.license must be a URL");
      for (const d of asArray(doc.distribution as JsonLd[] | undefined)) {
        if (d["@type"] !== "DataDownload") errors.push("Dataset.distribution items must be DataDownload");
        if (!isUrl(d.contentUrl)) errors.push("DataDownload.contentUrl required");
      }
      const creator = doc.creator as JsonLd | undefined;
      if (creator && !isText(creator.name)) errors.push("Dataset.creator.name required");
      break;
    }
    case "WebSite": {
      if (!isText(doc.name)) errors.push("WebSite.name required");
      if (!isUrl(doc.url)) errors.push("WebSite.url must be a URL");
      break;
    }
    case "WebPage": {
      if (!isText(doc.name)) errors.push("WebPage.name required");
      if (!isUrl(doc.url)) errors.push("WebPage.url must be a URL");
      break;
    }
    case "Person": {
      if (!isText(doc.name)) errors.push("Person.name required");
      break;
    }
    case "FAQPage":
      errors.push("FAQPage is not used: Google removed the FAQ rich result (May 2026)");
      break;
    default:
      errors.push(`Unknown @type ${String(type)}`);
  }
  // A declared action must have a target on this host (the Declare audit's own rule): a schema.org fact, never a link off the site.
  const pa = doc.potentialAction as JsonLd | undefined;
  if (pa) {
    const target = pa.target as JsonLd | undefined;
    const template = typeof target?.urlTemplate === "string" ? target.urlTemplate : "";
    if (!isText(pa["@type"])) errors.push("potentialAction.@type required");
    if (!template.startsWith(absolute("/"))) errors.push("potentialAction.target.urlTemplate must be on this site");
  }
  return errors;
}

/** Safe for a <script> body: no "</script" in the JSON. */
export function serialize(doc: JsonLd | JsonLd[]): string {
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}
