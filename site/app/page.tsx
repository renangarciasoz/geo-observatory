import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, CardEyebrow, CardTitle, InfoCard, PostCard, StatCard } from "@/components/cards";
import { Composer, FocusChip } from "@/components/Composer";
import { FindingSpot, HeroIllustration } from "@/components/illustrations";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, Section } from "@/components/layout/Container";
import { Chip } from "@/components/ui";
import { platformSummary } from "@/lib/benchmarks";
import { getEstimate, getNumber } from "@/lib/data";
import { ordinal } from "@/lib/format";
import { DATA_FILES } from "@/lib/dataFiles";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import { website } from "@/lib/jsonld";
import { getAllPosts } from "@/lib/posts";
import { absolute, DATA_LICENSE_URL, DATA_URL, pageMetadata, REPO_URL, SITE_DESCRIPTION, SITE_TAGLINE } from "@/lib/siteMeta";

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_TAGLINE, description: SITE_DESCRIPTION, path: "/" }),
  // The home page keeps the site name first; every other page uses the template.
  title: { absolute: `geo-observatory: ${SITE_TAGLINE}` },
};

const FAQ = [
  {
    q: "Do you store my pages?",
    a: "No. The server fetches a page, measures it in memory and returns numbers. A site run and your check history live in your own browser and nowhere else.",
  },
  {
    q: "What happens when I paste a URL?",
    a: "That page is checked first, then every page of its site the sitemap or its links lead to, three at a time, in your browser. You get a site overview, the issues sorted by how many pages they touch, and a row per page.",
  },
  {
    q: "Why no Domain Rating?",
    a: "There is no free API for it. And in the data, Domain Rating was slightly negatively related to influence on all three platforms, so you aren't missing a lever.",
  },
  {
    q: "What does the score mean?",
    a: "The readiness score, 0 to 100, says how much of what the number one sources measurably do, your page does: page length weighs the rise of the length curve, a definition and a comparison weigh their measured effects, and a blocker sets it to 0. It is not a chance of being cited; we can't see the answer your page would get.",
  },
  {
    q: "Why so few suggestions?",
    a: "We only suggest a change when your page is outside the top-source range and the data measured an effect for that change. Everything else is shown as context, not advice.",
  },
  {
    q: "Which AI engines does this cover?",
    a: "The dataset covers ChatGPT, Google AI Overviews and Perplexity, collected once in 2026 by GEO Citation Lab. One snapshot, English only.",
  },
];

const STEPS = [
  ["Fetch", "Your page like a plain crawler, plus robots.txt and the sitemap, with a 10 second limit per page. No JavaScript runs."],
  ["Check", "Seven blocker rules with evidence (status, noindex, robots.txt for AI crawlers, canonical, thin HTML, paywall, title), then the metrics the dataset measured."],
  ["Compare", "Your numbers next to the top sources of the same length and industry. Only changes with a measured effect become actions."],
];

const PLATFORM_ORDER: PlatformKey[] = ["chatgpt", "google", "perplexity"];

const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => v.toFixed(2);
const int = (v: number) => Math.round(v).toLocaleString("en-US");
const pctOf = (v: number) => Math.round(v * 100);
const signed = (v: number, d = 1) => `${v > 0 ? "+" : ""}${v.toFixed(d)}`;

/** One paragraph per post, every number read from the tables (never typed), in the posts' order. */
function brief(): { slug: string; question: string; body: string }[] {
  const g = getNumber;
  const e = getEstimate;
  return [
    {
      slug: "platforms",
      question: "What does ChatGPT reward?",
      body: `A citation is a different event on each platform. ChatGPT cites ${f1(g("platform_summary", "[platform=chatgpt].sources_per_answer"))} sources per answer, Google AI Overviews ${f1(g("platform_summary", "[platform=google].sources_per_answer"))} and Perplexity ${f1(g("platform_summary", "[platform=perplexity].sources_per_answer"))}, and the median ChatGPT citation carries an influence score of ${f2(g("platform_summary", "[platform=chatgpt].median_influence"))} against ${f2(g("platform_summary", "[platform=google].median_influence"))} on Google and ${f2(g("platform_summary", "[platform=perplexity].median_influence"))} on Perplexity. A ChatGPT citation usually means the page shaped the answer; a Perplexity citation often means it made the list. Every other number on this site compares pages within one platform first, so the three can be read side by side.`,
    },
    {
      slug: "seo",
      question: "Does SEO help?",
      body: `Among cited pages, no. The correlation between Domain Rating and the influence percentile is ${f2(g("dr_correlation", "[platform=chatgpt].cor_dr_influence"))} on ChatGPT, ${f2(g("dr_correlation", "[platform=google].cor_dr_influence"))} on Google and ${f2(g("dr_correlation", "[platform=perplexity].cor_dr_influence"))} on Perplexity, slightly negative on all three. With length, structure, formats, platform and industry held fixed, a Domain Rating point is worth ${signed(g("model_summary", "linear.coefficients[term=domain_rating].estimate"), 3)} percentile points. Authority may get a page onto the list; it does not change how much the answer uses it once there, and the data cannot see the step before.`,
    },
    {
      slug: "length",
      question: "How long should a page be?",
      body: `Longer, up to about 2,000 words. Pages under 100 words sit at the ${ordinal(pctOf(g("length_curve", "[platform=google&length_band=<100].median_pct")))} influence percentile on Google and pages of 1,000 to 2,000 words at the ${ordinal(pctOf(g("length_curve", "[platform=google&length_band=1k-2k].median_pct")))}; ten times more words is worth about ${int(g("model_summary", "linear.coefficients[term=log_words].estimate"))} points in the model, with nothing else close. Past 2,000 words the curve flattens, and on ChatGPT the longest pages sit below the band beneath them. Inside one answer, the number one source is the longer page ${f1(e("top_vs_rest", "groups[platform=all].within_answer.top_is_longer_than_median_of_rest").value)}% of the time.`,
    },
    {
      slug: "formats",
      question: "Which formats help?",
      body: `At a fixed length, two of five. A definition sentence is worth ${signed(g("format_effects", "[term=definition].estimate"))} percentile points and a comparison ${signed(g("format_effects", "[term=comparison].estimate"))}. Numbers are ${signed(g("format_effects", "[term=numbers].estimate"))}, how-to steps ${signed(g("format_effects", "[term=howto].estimate"))}, and a Q&A layout ${signed(g("format_effects", "[term=qa format].estimate"))} with an interval that includes zero. Looked at raw, all five formats look good, because the pages that have them are longer; the model takes length out and three of them disappear. The checker asks for the two that remain and never for the others.`,
    },
    {
      slug: "page-types",
      question: "What kind of page wins?",
      body: `Cited pages fall into three types. Long reference articles, about ${int(g("page_types", "[cluster=Long reference articles].words"))} words, average the ${ordinal(pctOf(g("page_types", "[cluster=Long reference articles].influence")))} influence percentile. Thin pages, about ${int(g("page_types", "[cluster=Thin pages].words"))} words with no headings and the highest median Domain Rating at ${int(g("page_types", "[cluster=Thin pages].dr"))}, average the ${ordinal(pctOf(g("page_types", "[cluster=Thin pages].influence")))}. Focused pages from smaller sites, about ${int(g("page_types", "[cluster=Focused, smaller sites].words"))} words with ${f1(g("page_types", "[cluster=Focused, smaller sites].headings"))} headings per 1,000 words and a Domain Rating of ${int(g("page_types", "[cluster=Focused, smaller sites].dr"))}, average the ${ordinal(pctOf(g("page_types", "[cluster=Focused, smaller sites].influence")))}, the highest. A big domain does not save a short page.`,
    },
    {
      slug: "question-types",
      question: "Does the type of question change what gets used?",
      body: `The platform sets how many sources an answer carries; the question sets how the credit is shared. Pages cited for why questions sit at a median influence percentile of ${f1(e("question_types", "groups[question_type=why&platform=all].median_influence_pct").value)}, pages cited for how-to questions at ${f1(e("question_types", "groups[question_type=how_to&platform=all].median_influence_pct").value)}, and pages cited for what-is questions at ${f1(e("question_types", "groups[question_type=what_is&platform=all].median_influence_pct").value)}, with intervals that do not overlap. A what-is answer is a definition that many pages share; a why answer is an argument paraphrased from the page that made it. The site check classifies a typed question with the dataset's own rules.`,
    },
    {
      slug: "domain-types",
      question: "Who gets cited?",
      body: `Commercial sites, which is the dataset's word for ordinary websites, take ${f1(e("domain_types", "groups[domain_type=commercial&platform=all].share_of_citations").value)}% of all citations. Being used is a different ranking: encyclopedia pages with text were the number one source of their answer ${f1(e("domain_types", "groups[domain_type=encyclopedia&platform=all].top_source_rate").value)}% of the time, commercial pages ${f1(e("domain_types", "groups[domain_type=commercial&platform=all].top_source_rate").value)}% and news pages ${f1(e("domain_types", "groups[domain_type=news_media&platform=all].top_source_rate").value)}%. User-content platforms were unreadable ${f1(e("unreadable", "by_domain_type[domain_type=ugc_platform].unreadable").value)}% of the time, so their text almost never reached an answer. The type of page explains the gap better than the rating of the domain does.`,
    },
    {
      slug: "industries",
      question: "Do these patterns change by industry?",
      body: `The direction holds across the six labelled industries; the size moves. A definition goes with a ${f2(e("industries", "groups[category=news].format_lift_pct.definition.lift").value)}x higher median influence in news and ${f2(e("industries", "groups[category=commerce].format_lift_pct.definition.lift").value)}x in commerce, the smallest lift. The median cited technology page is ${int(e("industries", "groups[category=technology].median_words").value)} words and the median cited news page ${int(e("industries", "groups[category=news].median_words").value)}, which is why a news page that defines its terms stands out and a technology page that does so is doing what every other page does. The checker uses the industry to narrow the top sources it compares against, when the group is large enough.`,
    },
    {
      slug: "structure",
      question: "Does structure matter?",
      body: `A little, for headings; not much for the rest. Inside a length band, the correlation between headings per 1,000 words and the influence percentile is ${f2(g("structure", "metrics[metric=headings_per_1k].within_band_spearman_weighted"))}, small and positive in every band. For lists it is ${f2(g("structure", "metrics[metric=lists].within_band_spearman_weighted"))}, for tables ${f2(g("structure", "metrics[metric=tables].within_band_spearman_weighted"))} and for words per paragraph ${f2(g("structure", "metrics[metric=words_per_paragraph].within_band_spearman_weighted"))}, which is noise around zero. Raw structure counts look impressive because long pages have more of everything; held inside a band, structure is the honest null result, with headings as the one exception.`,
    },
    {
      slug: "unreadable",
      question: "Why can't 30% of citations be analysed?",
      body: `${f1(e("unreadable", "by_platform[platform=all].unreadable").value)}% of citations gave the dataset's crawler no usable text: ${f1(e("unreadable", "by_platform[platform=all].fetch_failed").value)}% of all citations failed to fetch, mostly sites blocking an unknown crawler, ${f1(e("unreadable", "by_platform[platform=all].video").value)}% were video pages, and ${f1(e("unreadable", "by_platform[platform=all].empty").value)}% returned HTML with no text in it. The share is similar on every platform. A page that cannot be read cannot have its text in an answer, which is why the checker's seven blocker rules come before everything else and why a blocked page scores 0.`,
    },
    {
      slug: "top-source",
      question: "What makes the number one source?",
      body: `Length, and little else that the checker can measure. In the same answer, the number one source is longer than the median of the other cited pages ${f1(e("top_vs_rest", "groups[platform=all].within_answer.top_is_longer_than_median_of_rest").value)}% of the time, and at the median it has ${signed(e("top_vs_rest", "groups[platform=all].features.words.diff").value, 0)} more words. It has more content formats than its neighbours ${f1(e("top_vs_rest", "groups[platform=all].within_answer.top_has_more_formats_than_median_of_rest").value)}% of the time, which is chance, and its Domain Rating differs from theirs by ${signed(e("top_vs_rest", "groups[platform=all].features.domain_rating.diff").value)} points, an interval that includes zero. The checker's targets are built from exactly these pages.`,
    },
    {
      slug: "model",
      question: "Can the model predict a citation?",
      body: `No, and the site does not pretend it can. The linear model explains ${pctOf(g("model_summary", "linear.r2"))}% of the variation in influence among cited pages, and the logistic model, set to flag as many pages as there are real top sources, is right ${f1(g("model_summary", "logistic.precision") * 100)}% of the time when it says top source, against a base rate of ${f1(g("model_summary", "logistic.base_rate") * 100)}%. Both only saw pages that were already cited. The readiness score is therefore a weighted tally of the measured effects, shown with its composition, and never a probability.`,
    },
  ];
}

const BRIEF = brief();

export default function HomePage() {
  const posts = getAllPosts();
  const findings = posts.filter((p) => p.kind === "finding");
  const explainers = posts.filter((p) => p.kind === "explainer");
  // The sample result the three cards open: one of this site's own posts, checked live.
  const sample = `/check?url=${encodeURIComponent(absolute("/posts/length"))}`;
  const citations = getNumber("dataset_overview", "citations");
  const answers = getNumber("dataset_overview", "answers");
  const questions = getNumber("dataset_overview", "questions");
  const domains = getNumber("dataset_overview", "domains");
  const withContent = getNumber("dataset_overview", "with_content_share.value");
  const rows = getNumber("dataset_overview", "meta.rows");
  const n = (v: number) => v.toLocaleString("en-US");

  return (
    <>
      <JsonLdScript docs={[website()]} />
      <Section className="pt-8 sm:pt-14">
        <Container>
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="text-[2.25rem] leading-[1.08] sm:text-[3.25rem] xl:text-[3.75rem]">{SITE_TAGLINE}</h1>
              <p className="mt-4 max-w-[52ch] text-lg text-muted">
                Paste a URL. We check that page and every page of its site the way a dataset of {n(citations)} AI citations was measured, and show you where they stand against the pages
                ChatGPT, Google and Perplexity actually relied on.
              </p>
            </div>
            <div className="mx-auto w-full max-w-[380px] text-text lg:col-span-5 lg:max-w-none">
              <HeroIllustration className="h-auto w-full" />
            </div>
          </div>
          <div className="mt-8 max-w-[760px]">
            <Composer allowDraft autoFocus scope="site" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <FocusChip>Check my site</FocusChip>
            <Chip href="/posts/platforms">What does ChatGPT reward?</Chip>
            <Chip href="/posts/seo">Does SEO help?</Chip>
            <Chip href="/methodology#data">See the data</Chip>
          </div>
          <p className="mt-4 text-sm text-muted">We don&apos;t store your pages. Only metrics come back, and the run stays in your browser.</p>
        </Container>
      </Section>

      <Section id="data" className="pt-0" aria-labelledby="data-heading">
        <Container>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="data-heading" className="text-2xl">
              The data behind every number here
            </h2>
            <p className="text-sm text-muted">
              GEO Citation Lab, CC BY 4.0, one snapshot from 2026 ·{" "}
              <Link href="/methodology#data" className="text-accent underline underline-offset-2">
                methodology
              </Link>
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="AI citations after cleaning" value={n(citations)} n={`${n(rows)} rows`} source="dataset overview" />
            <StatCard label="Answers, across 3 platforms" value={n(answers)} n={`${n(questions)} questions`} source="dataset overview" />
            <StatCard label="Distinct domains cited" value={n(domains)} source="dataset overview" />
            <StatCard label="Cited pages with readable text" value={`${Math.round(withContent)}%`} unit="of citations" source="dataset overview" />
          </div>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3" aria-label="Platforms">
            {PLATFORM_ORDER.map((key) => {
              const p = platformSummary.find((r) => r.platform === key);
              if (!p) return null;
              return (
                <Card key={key} as="li" padding="tight">
                  <CardEyebrow>
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: PLATFORMS[key].color }} aria-hidden="true" />
                    {PLATFORMS[key].label}
                  </CardEyebrow>
                  <p className="mt-1 text-sm">
                    <span className="display text-2xl font-semibold tabular">{p.sources_per_answer.toFixed(1)}</span> <span className="text-muted">sources per answer</span>
                  </p>
                  <p className="text-sm text-muted">
                    median influence {p.median_influence.toFixed(2)} · {n(p.answers)} answers
                  </p>
                </Card>
              );
            })}
          </ul>
        </Container>
      </Section>

      <Section id="findings" className="pt-0" aria-labelledby="findings-heading">
        <Container>
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="findings-heading" className="text-2xl">
              What we found
            </h2>
            <p className="text-sm text-muted">
              {findings.length} posts, each answering one question ·{" "}
              <Link href="/posts" className="text-accent underline underline-offset-2">
                all posts
              </Link>
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {findings.slice(0, 6).map((p) => (
              <PostCard key={p.slug} href={`/posts/${p.slug}`} title={p.title} takeaway={p.takeaway} tags={p.tags} readingTime={p.readingTime} art={<FindingSpot slug={p.slug} />} eyebrow={p.question} />
            ))}
          </div>
        </Container>
      </Section>

      <Section id="in-brief" className="pt-0" aria-labelledby="brief-heading">
        <Container width="content">
          <h2 id="brief-heading" className="text-2xl">
            The findings, in brief
          </h2>
          <p className="mt-3 text-muted">Twelve questions, one paragraph each, every number read from the published tables. The posts have the charts, the intervals and the limits.</p>
          <div className="mt-6 space-y-5 text-base leading-7">
            {BRIEF.map((b) => (
              <article key={b.slug} id={`brief-${b.slug}`} className="scroll-mt-24">
                <h3 className="text-lg font-semibold">
                  <Link href={`/posts/${b.slug}`} className="hover:text-accent">
                    {b.question}
                  </Link>
                </h3>
                <p className="mt-1">{b.body}</p>
              </article>
            ))}
          </div>
          <h3 className="mt-10 text-lg font-semibold">Compared to classic SEO advice</h3>
          <p className="mt-2 text-base leading-7">
            Most of what the data says is the same advice a careful editor would give, with the sizes attached. Write the whole answer, not a teaser: in the data that is length, and it is most of the
            measurable effect. Say what the thing is and how it differs from the nearest alternative: a definition and a comparison are the two formats that keep an effect at a fixed length. Make sure
            a plain crawler can read the page: about three in ten cited pages could not be read, and a blocked page scores 0 here. Where the data departs from the usual advice is on authority and on
            decoration. Compared to classic ranking, where links to the domain are a core signal, influence among cited pages has no positive relationship with Domain Rating on any platform. And
            compared to the checklists that ask for statistics, FAQ blocks and step lists, the data finds nothing to reward in numbers, Q&amp;A layouts or how-to formatting once length is held fixed.
            The difference between the two kinds of advice is not that one is wrong; it is that this site only passes on what it measured, and says so when it measured nothing.
          </p>
          <p className="mt-3 text-base leading-7">
            The two also differ in what they can promise. A ranking tool can watch a page move up or down for a query over weeks and attribute the move to a change. This site cannot: the data is one
            snapshot of pages that were already cited, and the model behind the effects explains about a fifth of the variation. So the checker describes a page against the top sources and stops
            there, and the score it shows is a tally of measured effects rather than a forecast. The posts above carry the intervals and the limits that make that honest, and the site runs its own
            checker on its own pages before every release.
          </p>
          <p className="mt-6 text-sm text-muted">
            Terms like influence percentile, top source and length band are defined in the{" "}
            <Link href="/glossary" className="text-accent underline underline-offset-2">
              glossary
            </Link>
            .
          </p>
        </Container>
      </Section>

      <Section className="pt-0" aria-labelledby="how-heading">
        <Container>
          <h2 id="how-heading" className="text-2xl">
            How a check works
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <InfoCard key={title} eyebrow={`0${i + 1}`} title={title}>
                {body}
              </InfoCard>
            ))}
          </ol>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 text-base leading-7">
              <h3 className="text-lg font-semibold">How to read a result</h3>
              <p>
                A result has three parts, in the order they matter. Blockers come first: seven facts about the page that stop an AI system from reading or indexing it, each shown with the evidence it
                rests on and a fix. A page with a blocker scores 0 until it is fixed, because nothing else about it can count while a crawler cannot read it.
              </p>
              <p>
                Data-backed checks come second: page length and the five content formats, the six metrics the dataset measured an effect for. A check fails only when the page is outside the
                top-source range and the data measured an effect for the change, and every action card says what the effect is, with its interval and the number of pages behind it. Formats with a
                negative or non-significant effect are never asked for.
              </p>
              <p>
                Everything else is context: where the page sits against the top sources of its length band on headings, paragraphs, lists, links and images, drawn as range bars without a good or bad
                colour, and a separate block for the things the dataset did not measure at all.
              </p>
            </div>
            <div className="space-y-3 text-base leading-7">
              <h3 className="text-lg font-semibold">How to read the score</h3>
              <p>
                The readiness score is a number from 0 to 100 that says how much of what the top sources measurably do, a page does. Each data-backed check weighs as many points as the data says it can
                move the influence percentile: length weighs the rise of the length curve up to the band where it flattens, a definition and a comparison weigh their measured effects, the rest weigh
                nothing. The composition is shown next to the number.
              </p>
              <p>
                It is not a chance of being cited. The dataset only has pages that were already cited, and the model behind the effects explains about a fifth of the variation in how much an answer
                leans on a page. A site score is the mean over the site&apos;s content pages; utility pages such as privacy, contact, about and index pages are checked for blockers but not scored.
              </p>
              <p>
                <Link href="/methodology#score" className="text-accent underline underline-offset-2">
                  The formula, on the methodology page
                </Link>
              </p>
            </div>
          </div>
        </Container>
      </Section>

      <Section id="people-and-agents" className="pt-0" aria-labelledby="use-heading">
        <Container>
          <h2 id="use-heading" className="text-2xl">
            Can people and agents use your site?
          </h2>
          <p className="mt-2 max-w-[68ch] text-base leading-7 text-muted">
            Every result scores four categories. AI answers compares the page with what AI answers relied on; People and Agents are accessibility checks that come from standards and vendor
            documentation, not from the citation dataset, with editorial weights the methodology lists. Nothing here says that passing them changes whether a page is cited or how an agent fares on it.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {/* Results links are nofollow: the result belongs to the checked page, not to this site (ADR 0026). */}
            <Card href={sample} rel="nofollow">
              <CardEyebrow>Tab 1</CardEyebrow>
              <CardTitle>AI answers</CardTitle>
              <CardBody>Blockers, the data-backed checks and the readiness score: what the pages AI answers leaned on measurably do, and whether this page does it.</CardBody>
              <p className="mt-3 text-sm text-accent">See a sample result &rarr;</p>
            </Card>
            <Card href={`${sample}#people`} rel="nofollow">
              <CardEyebrow>Tab 2</CardEyebrow>
              <CardTitle>People</CardTitle>
              <CardBody>Rules from WCAG 2.2 at level A and AA, on the HTML the server sent, grouped by criterion with the elements affected. Automated checks find part of the problems, and the tab says so.</CardBody>
              <p className="mt-3 text-sm text-accent">See the People tab &rarr;</p>
            </Card>
            <Card href={`${sample}#agents`} rel="nofollow">
              <CardEyebrow>Tab 3</CardEyebrow>
              <CardTitle>Agents</CardTitle>
              <CardBody>What an agent sees in the accessibility tree, then three counts: can it read the page, can it act on the controls, does the site declare what it can do. Not proven to change anything yet.</CardBody>
              <p className="mt-3 text-sm text-accent">See the Agents tab &rarr;</p>
            </Card>
          </div>
          {explainers.length > 0 && (
            <>
              <h3 className="mt-8 text-lg font-semibold">Two explainers, not findings</h3>
              <p className="mt-1 text-sm text-muted">How agents read pages, how a site declares what it can do, and what the checks cannot tell you. Every outside claim is linked and dated; no number from the dataset.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {explainers.map((p) => (
                  <PostCard key={p.slug} href={`/posts/${p.slug}`} title={p.title} takeaway={p.takeaway} tags={p.tags} readingTime={p.readingTime} eyebrow={p.question} kind="explainer" />
                ))}
              </div>
            </>
          )}
        </Container>
      </Section>

      <Section className="pt-0" aria-labelledby="reuse-heading">
        <Container>
          <h2 id="reuse-heading" className="text-2xl">
            Reuse the numbers
          </h2>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card as="article">
              <CardEyebrow>Open data</CardEyebrow>
              <CardTitle>Every number on this site comes from one of {DATA_FILES.length} open tables you can download</CardTitle>
              <CardBody>
                Aggregates only, CC BY 4.0 with attribution to GEO Citation Lab: the platform summary, the length curve, the format effects, the page types, the question and domain types, the
                checker benchmarks and the rest. The methodology page lists them with the method behind each one. The checker and the whole site are open source.
              </CardBody>
              <p className="mt-3 text-sm">
                <Link href="/methodology#data" className="text-accent underline underline-offset-2">
                  Download the tables
                </Link>
                <span className="mx-2 text-muted">·</span>
                <a href={REPO_URL} className="text-accent underline underline-offset-2">
                  Source code and documentation
                </a>
              </p>
            </Card>
            <Card as="article">
              <CardEyebrow>About the data</CardEyebrow>
              <CardTitle>One snapshot of what three engines cited, measured the same way for every page</CardTitle>
              <CardBody>
                GEO Citation Lab sent {n(questions)} questions to ChatGPT, Google AI Overviews and Perplexity in 2026, kept every cited page, and measured its text. We cleaned the rows, compared
                within each platform, and publish only aggregates: no cited URLs, no page text. Only cited pages are in the data, so nothing here predicts whether a page gets picked.
              </CardBody>
              <p className="mt-3 text-sm">
                <a href={DATA_URL} className="text-accent underline underline-offset-2">
                  GEO Citation Lab
                </a>
                <span className="mx-2 text-muted">·</span>
                <a href={DATA_LICENSE_URL} className="text-accent underline underline-offset-2">
                  CC BY 4.0
                </a>
                <span className="mx-2 text-muted">·</span>
                <Link href="/methodology" className="text-accent underline underline-offset-2">
                  Methodology
                </Link>
                <span className="mx-2 text-muted">·</span>
                <Link href="/about" className="text-accent underline underline-offset-2">
                  About
                </Link>
              </p>
            </Card>
          </div>
        </Container>
      </Section>

      <Section className="pt-0" aria-labelledby="faq-heading">
        <Container width="content">
          <h2 id="faq-heading" className="text-2xl">
            Questions
          </h2>
          <div className="mt-6 divide-y divide-border rounded-[var(--card-radius)] border border-border bg-surface">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                  <span className="mr-2 inline-block text-accent transition-transform group-open:rotate-90">&rsaquo;</span>
                  {item.q}
                </summary>
                <p className="mt-2 pl-5 text-sm text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
