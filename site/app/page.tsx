import type { Metadata } from "next";
import { Composer, FocusChip } from "@/components/Composer";
import { Chip, Container, LinkCard, Section } from "@/components/ui";
import { FINDINGS } from "@/lib/findings";

export const metadata: Metadata = {
  title: "geo-observatory: will AI answers lean on your page?",
};

const FAQ = [
  {
    q: "Do you store my page?",
    a: "No. The server fetches it, measures it in memory and returns numbers. The URL you typed stays in your browser's address bar and nowhere else.",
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
    q: "Which AI engines does this cover?",
    a: "The dataset covers ChatGPT, Google AI Overviews and Perplexity, 602 prompts, collected once in 2026 by GEO Citation Lab. One snapshot, English only.",
  },
  {
    q: "Where does the data come from?",
    a: "GEO Citation Lab, CC BY 4.0. The analysis was a UCLA Data Visualization class project. The methodology page has the details.",
  },
];

export default function HomePage() {
  return (
    <>
      <Section className="pt-10 sm:pt-16">
        <Container>
          <h1 className="text-[2rem] font-semibold leading-[1.15] tracking-tight sm:text-[2.75rem]">
            Will AI answers lean on your page?
          </h1>
          <p className="mt-4 max-w-[56ch] text-lg text-muted">
            Paste a URL. We measure it the way a dataset of 23,000 AI citations was measured, and show you where it
            stands against the pages ChatGPT, Google and Perplexity actually relied on.
          </p>
          <div className="mt-8">
            <Composer />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <FocusChip>Check my page</FocusChip>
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
            <h2 className="text-2xl font-semibold tracking-tight">What we found</h2>
            <p className="text-sm text-muted">23,337 citations, 3 platforms, 602 prompts</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {FINDINGS.map((f) => (
              <LinkCard key={f.slug} href={f.href} title={f.title} tags={f.tags}>
                {f.short}
              </LinkCard>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ["Fetch", "We fetch your page like a plain crawler, with a 10 second limit. No JavaScript runs."],
              ["Measure", "We pull out the main content and count what the dataset counted: words, headings, lists, and five content formats."],
              ["Compare", "We put your numbers next to the top sources of the same length and industry, and link each gap to the finding behind it."],
            ].map(([title, body], i) => (
              <li key={title} className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
                <p className="text-xs text-muted">Step {i + 1}</p>
                <p className="mt-1 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
          <div className="mt-6 divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                  <span className="mr-2 inline-block text-muted transition-transform group-open:rotate-90">&rsaquo;</span>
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
