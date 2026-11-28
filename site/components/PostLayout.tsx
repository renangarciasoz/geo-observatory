import Link from "next/link";
import type { ReactNode } from "react";
import { Callout, Card, CardBody, CardTitle, StatCard } from "@/components/cards";
import { FindingSpot } from "@/components/illustrations";
import { Container, Grid } from "@/components/layout/Container";
import { FINDINGS, neighbours, type Finding } from "@/lib/findings";
import { keyNumbers, readingTime } from "@/lib/keyNumbers";

/**
 * Post layout (ADR 0019). From 1024 px: sticky table of contents on the
 * left (2 columns), the article in the middle (7), a sticky right rail (3)
 * with key numbers, the checker and related posts. Below that: one column,
 * the table of contents in a disclosure.
 */
const TOC = [
  { id: "chart", label: "The chart" },
  { id: "finding", label: "What we found" },
  { id: "caveat", label: "Caveat" },
  { id: "numbers", label: "Key numbers" },
  { id: "related", label: "Related" },
];

export function PostLayout({ finding, children, cta }: { finding: Finding; children: ReactNode; cta?: { href: string; label: string } }) {
  const { prev, next, index } = neighbours(finding.slug);
  const stats = keyNumbers(finding.slug);
  const related = FINDINGS.filter((f) => f.slug !== finding.slug).slice(0, 3);

  const tocList = (
    <ol className="space-y-1.5 text-sm">
      {TOC.map((t) => (
        <li key={t.id}>
          <a href={`#${t.id}`} className="text-muted hover:text-text">
            {t.label}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <Container className="py-8 sm:py-12">
      <p className="text-sm text-muted">
        <Link href="/#findings" className="hover:text-text">
          &larr; All findings
        </Link>
        <span className="mx-2">&middot;</span>
        Finding {index + 1} of {FINDINGS.length}
        <span className="mx-2">&middot;</span>
        {readingTime(finding)}
      </p>

      <Grid className="mt-6">
        <aside className="lg:col-span-2">
          <details className="rounded-[var(--card-radius)] border border-border bg-surface px-4 py-3 lg:hidden">
            <summary className="cursor-pointer text-sm font-medium">On this page</summary>
            <div className="mt-2">{tocList}</div>
          </details>
          <nav aria-label="On this page" className="hidden lg:sticky lg:top-6 lg:block">
            <p className="mb-2 text-xs uppercase tracking-wide text-muted">On this page</p>
            {tocList}
          </nav>
        </aside>

        <article className="min-w-0 lg:col-span-7">
          <div className="flex items-start gap-4">
            <div className="hidden shrink-0 text-text sm:block">
              <FindingSpot slug={finding.slug} className="h-16 w-auto" />
            </div>
            <div className="min-w-0">
              <h1 className="text-3xl leading-tight sm:text-4xl">{finding.title}</h1>
              <p className="mt-3 text-lg text-muted">{finding.subtitle}</p>
            </div>
          </div>

          <div id="chart" className="mt-8 scroll-mt-24">
            {children}
          </div>

          <section id="finding" className="prose-tight mt-10 scroll-mt-24 max-w-[68ch] text-base leading-7">
            <h2 className="mb-3 text-xl">What we found</h2>
            {finding.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>

          <div id="caveat" className="mt-8 max-w-[68ch] scroll-mt-24">
            <Callout variant="caveat">{finding.caveat}</Callout>
          </div>

          <section id="numbers" className="mt-10 scroll-mt-24 lg:hidden">
            <h2 className="mb-3 text-xl">Key numbers</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {stats.map((s) => (
                <StatCard key={s.label} {...s} />
              ))}
            </div>
          </section>

          <p className="mt-8">
            <Link href={cta?.href ?? "/"} className="text-accent underline underline-offset-2">
              {cta?.label ?? "Check your page"} &rarr;
            </Link>
          </p>

          <nav id="related" aria-label="Findings" className="mt-12 flex scroll-mt-24 flex-wrap justify-between gap-4 border-t border-border pt-6 text-sm">
            {prev ? (
              <Link href={prev.href} className="text-muted hover:text-text">
                &larr; {prev.question}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={next.href} className="text-muted hover:text-text">
                {next.question} &rarr;
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </article>

        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-6 space-y-4">
            <section aria-labelledby="rail-numbers">
              <h2 id="rail-numbers" className="mb-2 text-xs uppercase tracking-wide text-muted">
                Key numbers
              </h2>
              <div className="grid gap-3">
                {stats.map((s) => (
                  <StatCard key={s.label} {...s} />
                ))}
              </div>
            </section>
            <Card tone="soft" padding="tight">
              <CardTitle as="p">Check your page</CardTitle>
              <CardBody>See where a URL stands on this and the other findings.</CardBody>
              <Link href={cta?.href ?? "/"} className="mt-3 inline-flex w-fit items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
                {cta?.label ?? "Check a page"}
              </Link>
            </Card>
            <section aria-labelledby="rail-related">
              <h2 id="rail-related" className="mb-2 text-xs uppercase tracking-wide text-muted">
                Related
              </h2>
              <ul className="space-y-2">
                {related.map((f) => (
                  <li key={f.slug}>
                    <Link href={f.href} className="flex items-center gap-2 text-sm text-muted hover:text-text">
                      <FindingSpot slug={f.slug} className="h-6 w-auto shrink-0 text-text" />
                      <span>{f.question}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </aside>
      </Grid>
    </Container>
  );
}
