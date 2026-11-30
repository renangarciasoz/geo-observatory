import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { ScoreWeightsTable } from "@/components/ScoreWeightsTable";
import { benchmarks } from "@/lib/benchmarks";
import { DATA_FILES, dataFileUrl } from "@/lib/dataFiles";
import { breadcrumbs, dataset, webPage } from "@/lib/jsonld";
import { DATA_LICENSE_URL, DATA_URL, pageMetadata, REPO_URL } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "How is influence measured, and how does the checker measure a page?",
  description: "Where the data comes from, how the influence score and percentiles work, how the checker measures a page the same way, the seven blocker rules, and the limits of a dataset of cited pages only.",
  path: "/methodology",
});

const TOC = [
  ["data", "Data"],
  ["cleaning", "Cleaning"],
  ["influence", "How influence is measured"],
  ["percentiles", "Percentiles within platform"],
  ["checker", "How the checker measures your page"],
  ["blockers", "Blockers and the checklist"],
  ["score", "How we score"],
  ["site-run", "How a site run works"],
  ["honest", "How the numbers stay honest"],
  ["reuse", "Reusing the data"],
  ["limitations", "Limitations"],
];

function H2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-2xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

export default function MethodologyPage() {
  return (
    <Container width="content" className="py-8 sm:py-12">
      <JsonLdScript docs={[dataset(), webPage("Methodology", "/methodology"), breadcrumbs([{ name: "Home", path: "/" }, { name: "Methodology" }])]} />
      <PageTitle
        eyebrow={
          <Link href="/" className="hover:text-text">
            Home
          </Link>
        }
        title="Methodology"
        lede="Short version of how the numbers on this site were made, and what they can and can't say."
      />

      <nav aria-label="On this page" className="mb-10 text-sm text-muted">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {TOC.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="hover:text-text">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-12 text-base leading-7">
        <section className="space-y-3">
          <H2 id="data">Data</H2>
          <p>
            The dataset is the 01-experiments release of{" "}
            <a href={DATA_URL} className="underline underline-offset-2">
              GEO Citation Lab
            </a>
            , licensed CC BY 4.0. It covers 602 controlled prompts sent to ChatGPT, Google AI Overviews and Perplexity, with 23,745 citation records and 72 extracted features per record. One row is one cited page inside one answer.
          </p>
          <p>
            The pipeline fetched each cited page, kept the main content block (python readability), and measured it: word count, headings, paragraphs, lists, tables, images, links, and five content formats found with text patterns (numbers, definition, how-to steps, comparison, Q&amp;A). The paper behind the dataset is &ldquo;From Citation Selection to Citation Absorption&rdquo; (arXiv:2604.25707).
          </p>
          <p>
            The analysis was a UCLA Data Visualization class project, written in R. The code is in the{" "}
            <a href={REPO_URL} className="underline underline-offset-2">
              repository
            </a>
            . This site only publishes aggregates from it.
          </p>
          <h3 className="text-lg font-semibold">The published tables</h3>
          <p>
            Every number on this site is read from one of these tables. They are aggregates only, licensed{" "}
            <a href={DATA_LICENSE_URL} className="underline underline-offset-2">
              CC BY 4.0
            </a>{" "}
            with attribution to GEO Citation Lab. Each one downloads as a JSON file; the method behind each is written up in the{" "}
            <a href={`${REPO_URL}/blob/main/data/public/README.md`} className="underline underline-offset-2">
              data documentation
            </a>{" "}
            in the repository. Last built {benchmarks.generated_at}.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {DATA_FILES.map((f) => (
              <li key={f.name}>
                <span className="font-medium">{f.title}</span>
                <span className="text-muted">: {f.what}. </span>
                <a href={dataFileUrl(f.name)} className="underline underline-offset-2" download>
                  Download
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <H2 id="cleaning">Cleaning</H2>
          <ul className="list-disc space-y-2 pl-5">
            <li>5,594 pages failed to download and 635 came back empty. Another 1,000 or so were YouTube pages where only the footer was read. Their page metrics were stored as zeros. We set them to missing instead (7,224 rows), and they stay out of every page-level result.</li>
            <li>408 Chinese-language pages were dropped. The format patterns and word counts are built for English.</li>
            <li>Domain Rating was joined by domain from DataForSEO lookups (91.8% of rows matched) and rescaled from 0 to 1,000 to the usual 0 to 100. Backlink and traffic columns were empty and dropped.</li>
            <li>Two parsing errors were set to missing: list density above 5 and average sentences over 100 words.</li>
            <li>Industry is known for six question sets (commerce, finance, healthcare, local, news, technology). 28% of rows have no industry and are left out of industry comparisons only.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <H2 id="influence">How influence is measured</H2>
          <p>
            The dataset scores each cited page by how much of the answer it seems to have shaped. The score is a weighted sum of five parts: how many times the answer links to the page (20%), how early the first link appears (15%), how many answer paragraphs link to it (20%), TF-IDF cosine similarity between page text and answer text (25%), and shared two- and three-word phrases (20%).
          </p>
          <p>
            Those five parts are never used as predictors in the analysis. They are the outcome. Everything on this site relates page features (length, structure, formats, authority) to that outcome.
          </p>
          <p>
            &ldquo;Top source&rdquo; means the page with the highest influence score among the sources of one answer. About {Math.round(benchmarks.top_source_rate * 100)}% of pages with text were the top source of their answer.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="percentiles">Percentiles within platform</H2>
          <p>
            ChatGPT cites about 7 sources per answer and Perplexity about 17, so a raw influence score of 0.1 means something different on each. Every result on this site uses the page&apos;s percentile within its platform (0 = least influential cited page on that platform, 100 = most). After that, a 60th-percentile page on ChatGPT and a 60th-percentile page on Perplexity are comparable.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="checker">How the checker measures your page</H2>
          <ul className="list-disc space-y-2 pl-5">
            <li>We fetch the page server side with a plain HTTP request and a transparent user agent, no JavaScript, 10 seconds and 3 MB at most, following up to 3 redirects. Private and internal addresses are refused.</li>
            <li>We take the main content block with Mozilla&apos;s Readability. The dataset used the Python readability library. They are two implementations of the same idea and draw slightly different boundaries on some pages, so we show ranges, not exact ranks.</li>
            <li>We count what the dataset counted, with the same text patterns: a definition is a sentence containing &ldquo;is a&rdquo;, &ldquo;refers to&rdquo;, &ldquo;defined as&rdquo; or &ldquo;means&rdquo;; a comparison contains &ldquo;vs&rdquo;, &ldquo;versus&rdquo;, &ldquo;compared to&rdquo; or &ldquo;difference between&rdquo;; and so on. Words are runs of two or more letters.</li>
            <li>We compare your numbers with pages in the same length band (under 100, 100 to 500, 500 to 1k, 1k to 2k, 2k to 5k, 5k+ words) and, if you picked one, the same industry. &ldquo;Top sources&rdquo; are the number one sources; the middle half is their 25th to 75th percentile. Groups with fewer than {benchmarks.min_group_size} top sources fall back to all industries, and the page says so.</li>
            <li>The page type is the closest of the three clusters on length and headings per 1,000 words. The original clustering also used Domain Rating, formats and title match, so this is an approximation.</li>
            <li>The page body is parsed in memory and dropped. We don&apos;t log URLs or page content. The benchmarks were built on {benchmarks.generated_at} from {benchmarks.rows_with_content.toLocaleString("en-US")} pages with text.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <H2 id="blockers">Blockers and the checklist</H2>
          <p>
            Before the comparison, seven technical rules run on what the server sent: the HTTP status and redirect chain, noindex in a meta tag or the X-Robots-Tag header, robots.txt rules for the AI
            crawlers, a canonical that points elsewhere, very little text in the server HTML, paywall markup, and a missing title or h1. Each rule reports the exact evidence (the status chain, the
            header value, the robots.txt line) and a fix. They are facts about the page, not findings from the dataset, which is why they sit in their own block.
          </p>
          <p>
            The crawler list comes from the vendors&apos; own pages (OpenAI, Perplexity, Google, Anthropic), with the date each was checked. A disallow for a search or user crawler is a blocker; a
            disallow for a training crawler is a warning, because it does not change whether the page is cited.
          </p>
          <p>
            The checklist line counts how many of the seven blocker rules fired and how many of the six data-backed checks (page length and the five formats) pass.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="score">How we score</H2>
          <p>
            A page gets an overall readiness score from 0 to 100 and four category scores: AI answers, Crawl &amp; index, People and Agents. A site gets the mean over its pages. The overall is a
            weighted average of the categories, and each category is a weighted average of its audits, the way Lighthouse builds its scores. It is a readiness score, not a chance of being cited: only
            cited pages are in the data and the model explains about a fifth of the variation, so no number here predicts a citation.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <span className="font-medium">Every audit carries an evidence badge.</span> Measured: a measured effect in the citation dataset, and the weight is that effect. Standard: WCAG, ARIA or a
              vendor&apos;s documentation, with an editorial weight. Not proven: no standard requires it and nobody has measured it; the weight is editorial and small, smaller than any measured one.
            </li>
            <li>
              <span className="font-medium">AI answers</span> is the measured category. Page length weighs the rise of the pooled length curve from the shortest band to the band where the curve
              flattens; its credit is continuous, interpolated between one control point per band (the table below) in log words, with full credit from the plateau. A definition and a comparison weigh
              their linear-model coefficients. Formats with a negative or non-significant effect weigh nothing.
            </li>
            <li>
              <span className="font-medium">Crawl &amp; index</span> is the seven blocker rules as pass or fail audits. A found blocker sets this category and AI answers to 0 until it is fixed: nothing
              else matters on a page a crawler cannot read. A warning costs its weight.
            </li>
            <li>
              <span className="font-medium">People</span> is the WCAG 2.2 rules, weighted by impact the way Lighthouse weights axe rules. An audit a person must confirm (&ldquo;needs review&rdquo;,
              &ldquo;advice&rdquo;) is listed, not scored; the rules that need a browser say &ldquo;coming soon&rdquo; until the site runs them.
            </li>
            <li>
              <span className="font-medium">Agents</span> is Read, Act and Declare. Read rules are vendor documentation; Act and Declare are not proven to change agent success, so they weigh less, and
              Declare least. A Declare rule that finds nothing declared costs its small weight, so 100 overall means every audit passes, the not proven ones included.
            </li>
            <li>
              Utility pages (privacy, terms, contact, login, cart, search, listings, index pages) have no AI answers score; their overall uses the other three categories. That is a path rule, not a
              finding, and the page says which rule matched. A question typed into a site run is asked of every page and classified with the dataset&apos;s own rules.
            </li>
          </ul>
          <p className="text-sm text-muted">
            Sources, checked 2026-11-30: Lighthouse&apos;s{" "}
            <a href="https://developer.chrome.com/docs/lighthouse/performance/performance-scoring" className="underline underline-offset-2 hover:text-text">
              performance scoring
            </a>{" "}
            (a weighted average; the colour bands 0 to 49, 50 to 89, 90 to 100) and{" "}
            <a href="https://developer.chrome.com/docs/lighthouse/accessibility/scoring" className="underline underline-offset-2 hover:text-text">
              accessibility scoring
            </a>{" "}
            (pass or fail audits weighted by axe impact; manual audits not scored).
          </p>
          <h3 className="text-lg font-semibold">The weights, every one with its reason</h3>
          <ScoreWeightsTable />
        </section>

        <section className="space-y-3">
          <H2 id="site-run">How a site run works</H2>
          <p>
            A site run checks every page of a site the checker can find. The server does the discovery once: it reads robots.txt and the sitemap (or, failing that, the links on the home page), reads
            llms.txt, and returns the list of same-site page URLs, up to two thousand. Everything after that happens in your browser. It asks the server to check the pages three at a time, each one
            exactly as a single check would, and every checked page returns the same-site links it contains, which join the queue. That is how the run reaches pages the sitemap left out. A page&apos;s
            identity ignores the scheme, a leading www and a trailing slash, so one page is checked once, and a page that redirects to one already checked is reported once.
          </p>
          <p>
            The run is saved in your browser, under the site&apos;s host name, after every page. Coming back to the site check shows the saved run instead of checking everything again; an unfinished
            run can be resumed, and &ldquo;check again&rdquo; starts over. Nothing about the run is stored on our side. The pages are fetched, measured in memory and forgotten, as in a single check.
          </p>
          <p>
            Pages are sorted into content pages and utility pages by their path: privacy, terms, cookie and legal pages, contact and about pages, login, account, cart, checkout and search pages, tag and
            category listings, pagination, glossaries, and single-segment index pages such as /blog or /posts are utility. Utility pages are checked for blockers (a broken page is broken whatever it is
            for) but are left out of the site score and the data-backed checks, because an AI answer does not cite a privacy policy for its substance and asking it for a comparison is noise. The list of
            path rules is short and public, and each utility page says which rule matched. The site score is the mean of every page&apos;s overall score, with a page that could not be fetched
            counting as 0; a utility page counts without its AI answers category.
          </p>
          <p>
            If you type a question, it is asked of every page: each page&apos;s title match is measured, the question is classified into the dataset&apos;s question types with the same rules the
            dataset used, and the overview shows what the data says about that type and which pages&apos; titles share words with it.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="honest">How the numbers stay honest</H2>
          <p>
            No number on this site is typed by hand. The posts, the home page, the key numbers in the margins and the checker&apos;s targets all read from the published tables at build time, so a
            number cannot drift from the data it describes. An automated test resolves every reference in every post against the tables and fails the build if one does not exist; another scans the prose
            for a figure with a unit that did not come from a table, allowing only the fixed parameters of the method such as the band boundaries and the confidence level.
          </p>
          <p>
            The tables themselves are aggregates only: medians, quartiles, rates, correlations and coefficients, with bootstrap confidence intervals where they apply. Any group with fewer than 30
            citations or pages is suppressed and listed as suppressed rather than shown with a wide interval. No row, no cited URL, no page text and no individual domain leaves the analysis; domain types
            are published, domains are not. The influence score&apos;s own components (link count, link position, paragraph coverage, text overlap) are never used as features of a page, because they
            are the outcome.
          </p>
          <p>
            A null result is a result. Where the data found nothing, the post says so, in the same place and with the same prominence as a finding: structure barely moves influence inside a length band,
            Domain Rating has no positive relationship with influence, the Q&amp;A format has no measurable effect. Advice that the dataset did not test is kept in its own block on the results page,
            labelled as not proven, with no target and no priority. Claims from outside the dataset, such as the vendors&apos; own documentation or the GEO paper, appear only in a labelled box with the
            source and the date it was read, and never mixed with our numbers.
          </p>
          <p>
            The site also runs its own checker on itself. Every content page on this site is expected to score 100 with no blocker, and a script checks that against the published copy before a release,
            alongside a check that every page is served as complete HTML without JavaScript.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="reuse">Reusing the data</H2>
          <p>
            The tables listed above are free to reuse under{" "}
            <a href={DATA_LICENSE_URL} className="underline underline-offset-2">
              CC BY 4.0
            </a>
            . Attribute the source data to GEO Citation Lab, with a link to{" "}
            <a href={DATA_URL} className="underline underline-offset-2">
              the dataset
            </a>
            , and the aggregates to geo-observatory, with a link to this page. A short form that covers both: &ldquo;Aggregates from geo-observatory, based on GEO Citation Lab (CC BY 4.0)&rdquo;. If you
            reuse a single number, link the post it comes from so that readers get its interval and its limits with it.
          </p>
          <p>
            Each table has a stable address and a method write-up in the repository, and the repository holds the code that built it, from the cleaning of the raw data to the bootstrap, so a result can
            be reproduced from the source. Questions about the method and reports of mistakes belong in the{" "}
            <a href={`${REPO_URL}/issues`} className="underline underline-offset-2">
              repository issues
            </a>
            . The dataset will be refreshed when GEO Citation Lab publishes a new release; the build date above says which release the current numbers come from.
          </p>
        </section>

        <section className="space-y-3">
          <H2 id="limitations">Limitations</H2>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Only cited pages.</strong> The dataset has no pages that were never cited. It explains what influential pages look like once cited, not what gets a page picked.</li>
            <li><strong>Correlation, not causation.</strong> The model explains about a fifth of the variation in influence. Pages with definitions are also longer, from certain sites, on certain topics. The adjusted effects are small next to length.</li>
            <li><strong>One snapshot.</strong> 602 prompts, collected once in 2026. Platforms change how they cite.</li>
            <li><strong>English only.</strong> Chinese pages were dropped and the format patterns are English.</li>
            <li><strong>A text-based score can&apos;t see video.</strong> YouTube was the most cited domain in the data and has no measurable text, so it was dropped. The checker refuses video URLs for the same reason.</li>
            <li><strong>Blocked pages.</strong> About a quarter of cited pages blocked the dataset&apos;s crawler. The checker uses a transparent user agent, so more sites will block it than blocked the dataset.</li>
          </ul>
          <p className="text-muted">
            Questions about the method belong in the{" "}
            <a href={`${REPO_URL}/issues`} className="underline underline-offset-2">
              repository issues
            </a>
            . The{" "}
            <Link href="/about" className="underline underline-offset-2">
              about page
            </Link>{" "}
            has the attribution.
          </p>
        </section>
      </div>
    </Container>
  );
}
