import type { Metadata } from "next";
import Link from "next/link";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { breadcrumbs, webPage } from "@/lib/jsonld";
import { BENCHMARK_CONTACT, BENCHMARK_USER_AGENT, pageMetadata, REPO_URL } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "What is the geo-observatory benchmark agent doing on my site?",
  description: "A research study on whether web accessibility changes what AI agents can do on a page. What the agent does and does not do, how to opt out, and who to contact.",
  path: "/benchmark",
});

/**
 * The transparency page the benchmark's user-agent links to
 * (docs/benchmark/design.md). A site owner who sees the agent in their logs
 * lands here: what the study is, what the agent does and never does, how to
 * opt out, and a contact. A utility page: checked for blockers, not scored.
 */
export default function BenchmarkPage() {
  return (
    <Container width="content" className="py-8 sm:py-12">
      <JsonLdScript docs={[webPage("The benchmark agent", "/benchmark"), breadcrumbs([{ name: "Home", path: "/" }, { name: "Benchmark" }])]} />
      <PageTitle
        eyebrow={
          <Link href="/" className="hover:text-text">
            Home
          </Link>
        }
        title="The benchmark agent"
        lede="If you found this page through a user-agent string in your server logs, an AI agent run by this project visited your site as part of a research study. This page says what it did, what it never does, and how to opt out."
      />

      <div className="prose-tight space-y-4 text-base leading-7">
        <h2 className="mt-8 text-2xl">What the study is</h2>
        <p>
          geo-observatory is an open research project about how AI systems read web pages. The benchmark asks one question: does a page&apos;s accessibility, as measured by published standards, change
          whether an AI agent can complete a simple task on it? Nobody has measured that, so every accessibility result on this site is labelled &ldquo;not proven&rdquo; until the study has numbers.
          The full design, written before any data was collected, is public in the project repository.
        </p>

        <h2 className="mt-8 text-2xl">What the agent does</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Opens a small number of public pages on your site in a browser, the way a visitor would, and tries one of three tasks: find a page, read a value from a page, or fill in a form.</li>
          <li>Identifies itself on every request with this user-agent, which links back here:</li>
        </ul>
        <pre className="overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm">{BENCHMARK_USER_AGENT}</pre>
        <ul className="list-disc space-y-1 pl-5">
          <li>Reads your robots.txt before the first request and stays off any path it disallows, for its own user-agent and for the AI products&apos; fetcher names.</li>
          <li>Waits between requests, honours a crawl delay if you declare one, and runs one task at a time on your site. A site sees at most a few dozen page views in total.</li>
          <li>Records what it saw and whether the task worked. The published results are aggregates. Your site is not named unless you ask to be.</li>
        </ul>

        <h2 className="mt-8 text-2xl">What the agent never does</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>It never submits a form. The form task fills fields and stops; the harness blocks every submit click, every Enter key in a form and every POST request at the network layer.</li>
          <li>It never logs in, never creates an account, never buys anything, never adds to a cart.</li>
          <li>It never types real data. Form values are synthetic: a made-up name, an address at example.org, a fictional phone number.</li>
          <li>It never solves a captcha or retries with a different identity. A challenge page ends the run.</li>
          <li>It never downloads files, never follows links off your site, and carries no cookies between runs.</li>
          <li>It never stores your pages. Logs keep addresses, status codes and the structure the agent read, for grading; page text is not kept and not published.</li>
        </ul>

        <h2 className="mt-8 text-2xl">How to opt out</h2>
        <p>Any of these works, and the harness checks the first two before every run:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Add this to your robots.txt. The agent reads it before its first request and stops:
            <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm">{`User-agent: geo-observatory-benchmark\nDisallow: /`}</pre>
          </li>
          <li>Disallow any of the AI fetchers (ChatGPT-User, Claude-User, Perplexity-User, Google-Agent): the agent treats a rule against any of them as a rule against itself.</li>
          <li>Write to the contact below with your domain. Your site is removed from the study and its rows are dropped from anything published.</li>
        </ul>

        <h2 className="mt-8 text-2xl">Contact</h2>
        <p>
          {BENCHMARK_CONTACT.label}:{" "}
          <a href={BENCHMARK_CONTACT.href} className="text-accent underline underline-offset-2">
            {BENCHMARK_CONTACT.text}
          </a>
          . The study&apos;s design, its code and its results are in the{" "}
          <a href={REPO_URL} className="text-accent underline underline-offset-2">
            project repository
          </a>
          . The project is run by{" "}
          <Link href="/about" className="text-accent underline underline-offset-2">
            Renan Garcia
          </Link>
          .
        </p>

        <h2 className="mt-8 text-2xl">Status</h2>
        <p>
          As of 2026-11-30 the study is designed, the ten pilot sites and the budget are approved, and nothing has run yet: the harness is tested on local pages first, then two practice
          sites, then the rest. This page is updated when that changes.
        </p>
      </div>
    </Container>
  );
}
