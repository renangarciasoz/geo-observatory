import type { Metadata } from "next";
import { Composer, FocusChip } from "@/components/Composer";
import { FindingSpot, HeroIllustration } from "@/components/illustrations";
import { Chip, Container, LinkCard, Section } from "@/components/ui";
import { FINDINGS } from "@/lib/findings";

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
    a: "The dataset covers ChatGPT, Google AI Overviews and Perplexity, 602 prompts, collected once in 2026 by GEO Citation Lab. One snapshot, English only.",
  },
];

export default function HomePage() {
  return (
    <>
      <Section className="pt-8 sm:pt-14">
        <Container wide>
          <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <h1 className="text-[2.25rem] leading-[1.08] sm:text-[3.25rem]">Will AI answers lean on your page?</h1>
              <p className="mt-4 max-w-[52ch] text-lg text-muted">
                Paste a URL. We measure it the way a dataset of 23,000 AI citations was measured, and show you where it stands against the
                pages ChatGPT, Google and Perplexity actually relied on.
              </p>
            </div>
            <div className="mx-auto w-full max-w-[380px] text-text lg:max-w-none">
              <HeroIllustration className="h-auto w-full" />
            </div>
          </div>
          <div className="mt-8 max-w-[760px]">
            <Composer allowDraft autoFocus />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <FocusChip>Check my page</FocusChip>
            <Chip href="/site">Check a whole site</Chip>
            <Chip href="/platforms">What does ChatGPT reward?</Chip>
            <Chip href="/seo">Does SEO help?</Chip>
            <Chip href="/methodology#data">See the data</Chip>
          </div>
          <p className="mt-4 text-sm text-muted">We don&apos;t store your page. Only metrics come back.</p>
        </Container>
      </Section>

      <Section id="findings" className="pt-0">
        <Container wide>
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">What we found</h2>
            <p className="text-sm text-muted">23,337 citations, 3 platforms, 602 prompts</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FINDINGS.map((f) => (
              <LinkCard key={f.slug} href={f.href} title={f.title} tags={f.tags} art={<FindingSpot slug={f.slug} />}>
                {f.short}
              </LinkCard>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className="text-2xl">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ["Fetch", "We fetch your page like a plain crawler, plus robots.txt, with a 10 second limit. No JavaScript runs."],
              ["Check", "Seven blocker rules with evidence (status, noindex, robots.txt for AI crawlers, canonical, thin HTML, paywall, title), then the metrics the dataset measured."],
              ["Compare", "Your numbers next to the top sources of the same length and industry. Only changes with a measured effect become actions."],
            ].map(([title, body], i) => (
              <li key={title} className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
                <p className="font-mono text-xs text-accent">0{i + 1}</p>
                <p className="mt-1 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className="text-2xl">Questions</h2>
          <div className="mt-6 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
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
