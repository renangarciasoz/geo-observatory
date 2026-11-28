import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, CardEyebrow, CardTitle, InfoCard, PostCard, StatCard } from "@/components/cards";
import { Composer, FocusChip } from "@/components/Composer";
import { FindingSpot, HeroIllustration } from "@/components/illustrations";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, Section } from "@/components/layout/Container";
import { Chip } from "@/components/ui";
import { platformSummary } from "@/lib/benchmarks";
import { getNumber } from "@/lib/data";
import { DATA_FILES, dataFileUrl } from "@/lib/dataFiles";
import { PLATFORMS, type PlatformKey } from "@/lib/findings";
import { website } from "@/lib/jsonld";
import { getAllPosts } from "@/lib/posts";
import { DATA_LICENSE_URL, DATA_URL, pageMetadata, REPO_URL, SITE_DESCRIPTION, SITE_TAGLINE } from "@/lib/siteMeta";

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

export default function HomePage() {
  const posts = getAllPosts();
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
            <StatCard label="AI citations after cleaning" value={n(citations)} n={`${n(rows)} rows`} source="dataset_overview.json" />
            <StatCard label="Answers, across 3 platforms" value={n(answers)} n={`${n(questions)} questions`} source="dataset_overview.json" />
            <StatCard label="Distinct domains cited" value={n(domains)} source="dataset_overview.json" />
            <StatCard label="Cited pages with readable text" value={`${Math.round(withContent)}%`} unit="of citations" source="dataset_overview.json" />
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
              {posts.length} posts, each answering one question ·{" "}
              <Link href="/posts" className="text-accent underline underline-offset-2">
                all posts
              </Link>
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {posts.slice(0, 6).map((p) => (
              <PostCard key={p.slug} href={`/posts/${p.slug}`} title={p.title} takeaway={p.takeaway} tags={p.tags} readingTime={p.readingTime} art={<FindingSpot slug={p.slug} />} eyebrow={p.question} />
            ))}
          </div>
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
        </Container>
      </Section>

      <Section className="pt-0" aria-labelledby="reuse-heading">
        <Container>
          <h2 id="reuse-heading" className="text-2xl">
            Reuse the numbers
          </h2>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card as="article">
              <CardEyebrow>For developers</CardEyebrow>
              <CardTitle>Every aggregate is a JSON file at a stable URL</CardTitle>
              <CardBody>
                {DATA_FILES.length} files, aggregates only, CC BY 4.0 with attribution to GEO Citation Lab. The method behind each one is in the repository&apos;s data/public/README.md. The checker
                itself is open source; a command-line version and an MCP server are on the backlog, not promised.
              </CardBody>
              <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {DATA_FILES.map((f) => (
                  <li key={f.name}>
                    <a href={dataFileUrl(f.name)} className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 font-mono text-muted hover:text-text" title={f.what}>
                      {f.name}.json
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm">
                <a href={REPO_URL} className="text-accent underline underline-offset-2">
                  Repository on GitHub
                </a>
                <span className="mx-2 text-muted">·</span>
                <a href={`${REPO_URL}/blob/main/data/public/README.md`} className="text-accent underline underline-offset-2">
                  Method per file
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
