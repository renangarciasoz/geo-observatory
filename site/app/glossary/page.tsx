import type { Metadata } from "next";
import Link from "next/link";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { breadcrumbs, webPage } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "What do the terms on this site mean?",
  description: "Short definitions of every term the posts and the checker use: influence score and percentile, top source, length band, formats, blockers, data-backed checks, the readiness score, and more.",
  path: "/glossary",
});

interface Term {
  id: string;
  term: string;
  definition: string;
  /** Where the term is used most. */
  see?: { href: string; label: string };
}

/** One sentence or two each, plain words, no numbers: the numbers live in the posts and the tables. */
const TERMS: Term[] = [
  { id: "influence-score", term: "Influence score", definition: "The dataset's measure of how much a cited page shaped its answer, from 0 to 1. It combines how often the answer links to the page, how early, how many answer paragraphs link to it, and how much of the page's wording appears in the answer.", see: { href: "/methodology#influence", label: "Methodology" } },
  { id: "influence-percentile", term: "Influence percentile", definition: "Where a citation's influence score ranks among the citations of the same platform, from 0 to 100. The platforms cite so differently that raw scores cannot be compared across them; percentiles can.", see: { href: "/posts/platforms", label: "What does ChatGPT reward?" } },
  { id: "citation", term: "Citation", definition: "One cited page inside one answer. The same page cited in two answers is two citations. The dataset's rows are citations." },
  { id: "answer", term: "Answer", definition: "One response from one platform to one question, with its list of cited pages." },
  { id: "platform", term: "Platform", definition: "One of the three AI answer products the dataset queried: ChatGPT, Google AI Overviews and Perplexity." },
  { id: "top-source", term: "Top source", definition: "The cited page with the highest influence score in one answer, the page the answer leaned on most. The checker's targets are the top sources' quartiles.", see: { href: "/posts/top-source", label: "What makes the number one source?" } },
  { id: "sources-per-answer", term: "Sources per answer", definition: "Citations divided by distinct answers, per platform. The number of pages an answer links to on average." },
  { id: "length-band", term: "Length band", definition: "One of six ranges of word count: under 100, 100 to 500, 500 to 1,000, 1,000 to 2,000, 2,000 to 5,000, and 5,000 and up. Every comparison on this site happens inside a band or one band up.", see: { href: "/posts/length", label: "How long should a page be?" } },
  { id: "plateau", term: "Plateau", definition: "The length band where the influence curve stops rising by at least one percentile point per band. Full length credit in the readiness score starts there." },
  { id: "middle-half", term: "Middle half", definition: "The range between the first and the third quartile of a group, the shaded band on the checker's range bars. Half of the group sits inside it." },
  { id: "format", term: "Content format", definition: "One of five text patterns the dataset looked for on a page: a definition sentence, a comparison, numbers, how-to steps, or a question-and-answer layout. Present or absent, detected by the same patterns on the dataset's pages and on yours.", see: { href: "/posts/formats", label: "Which formats help?" } },
  { id: "definition", term: "Definition (format)", definition: "A sentence containing \"is a\", \"refers to\", \"defined as\" or \"means\". One of the two formats with a positive measured effect at a fixed length." },
  { id: "comparison", term: "Comparison (format)", definition: "Text containing \"vs\", \"versus\", \"compared to\" or \"difference between\". The other format with a positive measured effect." },
  { id: "coefficient", term: "Coefficient", definition: "The model's estimate of a feature's effect in influence percentile points, with page length and the other features held fixed. Shown with its 95% confidence interval." },
  { id: "confidence-interval", term: "Confidence interval", definition: "The range of values compatible with the data at the 95% level. On this site most intervals come from a bootstrap: the statistic recomputed on a thousand resamples of the rows." },
  { id: "raw-lift", term: "Raw lift", definition: "The median influence percentile of pages with a feature divided by the median without it, with nothing held fixed. Larger than the model effect because the pages with the feature are also longer." },
  { id: "blocker", term: "Blocker", definition: "A fact about a page that stops an AI system from reading or indexing it: an HTTP error or long redirect chain, a noindex rule, a robots.txt rule for an AI crawler, a canonical pointing elsewhere, almost no text in the server HTML, paywall markup, or a missing title or h1. Seven rules, each with the evidence it rests on.", see: { href: "/methodology#blockers", label: "Blockers and the checklist" } },
  { id: "data-backed-check", term: "Data-backed check", definition: "A check on a metric with a measured effect: page length and the five formats. It fails when the page is outside the top-source range and the data measured an effect for the change. Formats with a negative or non-significant effect never fail." },
  { id: "action", term: "Action", definition: "A change the checker shows because a data-backed check failed. Every action card carries the effect size, its interval, the number of pages behind it, and the target range." },
  { id: "checklist-line", term: "Checklist line", definition: "The line under a result: how many of the seven blocker rules fired, and how many of the six data-backed checks pass. Two counts." },
  { id: "readiness-score", term: "Readiness score", definition: "A number from 0 to 100 for a page or a site, the weighted mean of four categories: AI answers (measured effects), Crawl and index, People and Agents (standards and documentation, editorial weights). Every audit carries a badge that says which, and the weights are one public table. 100 only when every audit passes. Not a chance of being cited.", see: { href: "/methodology#score", label: "How we score" } },
  { id: "site-run", term: "Site run", definition: "A check of every page of a site the checker can find, from the sitemap and by following links, three pages at a time in your browser. The run is saved in your browser only." },
  { id: "utility-page", term: "Utility page", definition: "A privacy, terms, contact, about, glossary, login, cart, search or index page. Checked for blockers in a site run, but left out of the site score and the data-backed checks, because AI answers do not cite such pages for their substance." },
  { id: "domain-rating", term: "Domain Rating", definition: "A 0 to 100 score of a domain's backlink strength from an SEO tool, one value per domain. In this data it has no positive relationship with influence among cited pages, and the checker does not measure it.", see: { href: "/posts/seo", label: "Does SEO help?" } },
  { id: "domain-type", term: "Domain type", definition: "The dataset's label for the kind of site a cited domain is, from a rule list on the hostname: encyclopedia, academic, government, nonprofit, news media, user-content platform, research, academic publishing, a named tech company, or commercial for everything else.", see: { href: "/posts/domain-types", label: "Who gets cited?" } },
  { id: "industry", term: "Industry", definition: "One of the six labelled question sets in the dataset: commerce, finance, healthcare, local, news and technology. The label is on the question, and every page cited for it inherits it.", see: { href: "/posts/industries", label: "Do these patterns change by industry?" } },
  { id: "question-type", term: "Question type", definition: "The dataset's label for the shape of a prompt, from a rule list on its wording: what-is, why, how-to, comparison, list, which, opinion, or other. The site check classifies a typed question with the same rules.", see: { href: "/posts/question-types", label: "Does the type of question change what gets used?" } },
  { id: "title-match", term: "Title match", definition: "The share of the question's words that appear in the page's title, from 0 to 1. Shown as context: the top sources matched their question about as often as the other cited pages." },
  { id: "page-type", term: "Page type", definition: "One of three groups cited pages fall into when sorted on length, structure, formats, authority and title match at once: long reference articles, thin pages, and focused pages from smaller sites. The checker assigns the nearest one on length and headings.", see: { href: "/posts/page-types", label: "What kind of page wins?" } },
  { id: "headings-per-1k", term: "Headings per 1,000 words", definition: "All heading tags in the main content divided by the word count, times a thousand. Undefined under 100 words. The one structure metric with a small, consistent link to influence.", see: { href: "/posts/structure", label: "Does structure matter?" } },
  { id: "main-content", term: "Main content", definition: "The part of a page left after the extractor removes navigation, header, footer, sidebars and scripts. Every count on this site is taken on it, with the dataset's and the checker's extractors drawing slightly different boundaries on some pages." },
  { id: "unreadable", term: "Unreadable", definition: "A citation whose page yielded no usable text to the dataset's crawler: the fetch failed, the page was a video, or the HTML was empty of text. About three in ten citations; every page-level finding is about the rest.", see: { href: "/posts/unreadable", label: "Why can't 30% of citations be analysed?" } },
  { id: "selection-absorption", term: "Selection and absorption", definition: "The two stages of citation in the dataset's framing: being picked as a source, and then being used in the answer. This data covers only the second, because every row is a page that was already cited." },
  { id: "aggregate", term: "Aggregate", definition: "A number computed over many rows: a median, a quartile, a rate, a coefficient. This site publishes aggregates only, never rows, cited URLs or page text." },
  { id: "accessibility-tree", term: "Accessibility tree", definition: "The browser's structured view of a page: one node per element that means something, each with a role, a name and a state, built from the HTML, the ARIA attributes and the styles. Screen readers read it, and so do agents that work from structure rather than pixels. The checker shows an approximation built from the HTML alone.", see: { href: "/posts/how-agents-read-your-site", label: "How AI agents read your site" } },
  { id: "accessible-name", term: "Accessible name", definition: "The text a control is known by in the accessibility tree: a link's text, an image's alternative, a field's label, or an ARIA label. A control with no name is one a screen reader announces as just \"button\" and an agent cannot choose. The order the name is computed in is a W3C standard.", see: { href: "/glossary#accessibility-tree", label: "Accessibility tree" } },
  { id: "aria-role", term: "ARIA role", definition: "What kind of thing an element is in the tree: link, button, checkbox, navigation, main. Most HTML elements have one built in; a role attribute sets one on an element that has none, such as a div made clickable. A clickable div with no role is not a control to anything that reads the tree." },
  { id: "landmark", term: "Landmark", definition: "A region of the page with a role that says what it is for: banner, navigation, main, complementary, contentinfo, search. Screen reader users jump between them; the tree preview indents everything under its landmark." },
  { id: "webmcp", term: "WebMCP", definition: "A draft web standard from a W3C community group that lets a page declare tools an in-browser agent can call: a form annotated with a tool name and description, or a tool registered in script. In a Chrome origin trial as of late 2026, in no other browser. The checker reports declared tools as an experiment, never as a score.", see: { href: "/posts/webmcp-and-declaring-actions", label: "WebMCP and declaring actions" } },
  { id: "agent-fetcher", term: "Agent fetcher and in-browser agent", definition: "Two ways an AI product reaches a page. A fetcher makes a plain HTTP request with its own user-agent token (ChatGPT-User, Claude-User, Perplexity-User, Google-Agent) and reads the HTML the server sends, running no script; robots.txt can name it, though the vendors say the rules may be ignored for a request a person made. An in-browser agent works inside a browser (Claude in Chrome, Perplexity Comet, OpenAI's cloud browser), sends a browser user-agent, and reads the rendered page and its accessibility tree; robots.txt does not reach it, a bot wall does.", see: { href: "/posts/how-agents-read-your-site", label: "How AI agents read your site" } },
];

export default function GlossaryPage() {
  return (
    <Container width="content" className="py-8 sm:py-12">
      <JsonLdScript docs={[webPage("Glossary", "/glossary"), breadcrumbs([{ name: "Home", path: "/" }, { name: "Glossary" }])]} />
      <PageTitle
        eyebrow={
          <Link href="/" className="hover:text-text">
            Home
          </Link>
        }
        title="Glossary"
        lede="Every term the posts and the checker use, in a sentence or two. The numbers live in the posts; this page has the words."
      />
      <nav aria-label="Terms" className="mb-8 text-sm text-muted">
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {TERMS.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`} className="hover:text-text">
                {t.term}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <dl className="space-y-6">
        {TERMS.map((t) => (
          <div key={t.id} id={t.id} className="scroll-mt-24">
            <dt className="text-lg font-semibold">{t.term}</dt>
            <dd className="mt-1 text-base leading-7">
              {t.definition}
              {t.see && (
                <>
                  {" "}
                  <Link href={t.see.href} className="text-accent underline underline-offset-2">
                    {t.see.label}
                  </Link>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Container>
  );
}
