import type { Metadata } from "next";
import Link from "next/link";
import { InfoCard, PostCard } from "@/components/cards";
import { Composer, FocusChip } from "@/components/Composer";
import { FindingSpot, HeroIllustration } from "@/components/illustrations";
import { Container, Section } from "@/components/layout/Container";
import { Chip } from "@/components/ui";
import { getNumber } from "@/lib/data";
import { getAllPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "geo-observatory: will AI answers lean on your page?",
};

const FAQ = [
  {
    q: "Do you store my page?",
    a: "No. The server fetches it, measures it in memory and returns numbers. Your check history, if you keep one, lives in your own browser and nowhere else.",
  },
  {
    q: "Why no Domain Rating?",
    a: "There is no free API for it. And in the data, Domain Rating was slightly negatively related to influence on all three platforms, so you aren't missing a lever.",
  },
  {
    q: "Is this a ranking score?",
    a: "No. We compare your page's features with the pages that were the number one source of an AI answer. We can't see the answer your page would get, so we can't score it.",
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
  ["Fetch", "Your page like a plain crawler, plus robots.txt, with a 10 second limit. No JavaScript runs."],
  ["Check", "Seven blocker rules with evidence (status, noindex, robots.txt for AI crawlers, canonical, thin HTML, paywall, title), then the metrics the dataset measured."],
  ["Compare", "Your numbers next to the top sources of the same length and industry. Only changes with a measured effect become actions."],
];

export default function HomePage() {
  const posts = getAllPosts();
  const citations = getNumber("dataset_overview", "citations");
  const questions = getNumber("dataset_overview", "questions");
  return (
    <>
      <Section className="pt-8 sm:pt-14">
        <Container>
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="text-[2.25rem] leading-[1.08] sm:text-[3.25rem] xl:text-[3.75rem]">Will AI answers lean on your page?</h1>
              <p className="mt-4 max-w-[52ch] text-lg text-muted">
                Paste a URL. We check that page and every page of its site the way a dataset of {citations.toLocaleString("en-US")} AI citations was measured, and show you where they stand
                against the pages ChatGPT, Google and Perplexity actually relied on.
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

      <Section id="findings" className="pt-0">
        <Container>
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">What we found</h2>
            <p className="text-sm text-muted">
              {citations.toLocaleString("en-US")} citations, 3 platforms, {questions.toLocaleString("en-US")} questions ·{" "}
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

      <Section className="pt-0">
        <Container>
          <h2 className="text-2xl">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <InfoCard key={title} eyebrow={`0${i + 1}`} title={title}>
                {body}
              </InfoCard>
            ))}
          </ol>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container width="content">
          <h2 className="text-2xl">Questions</h2>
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
