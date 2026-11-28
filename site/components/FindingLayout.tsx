import Link from "next/link";
import type { ReactNode } from "react";
import { FindingSpot } from "@/components/illustrations";
import { Callout, Container } from "@/components/ui";
import { FINDINGS, neighbours, type Finding } from "@/lib/findings";

export function FindingLayout({ finding, children, cta }: { finding: Finding; children: ReactNode; cta?: { href: string; label: string } }) {
  const { prev, next, index } = neighbours(finding.slug);
  return (
    <Container className="py-8 sm:py-12">
      <p className="text-sm text-muted">
        <Link href="/#findings" className="hover:text-text">
          &larr; All findings
        </Link>
        <span className="mx-2">&middot;</span>
        Finding {index + 1} of {FINDINGS.length}
      </p>
      <div className="mt-4 flex items-start gap-4">
        <div className="hidden shrink-0 text-text sm:block">
          <FindingSpot slug={finding.slug} className="h-16 w-auto" />
        </div>
        <div>
          <h1 className="text-3xl leading-tight sm:text-4xl">{finding.title}</h1>
          <p className="mt-3 text-lg text-muted">{finding.subtitle}</p>
        </div>
      </div>

      <div className="mt-8">{children}</div>

      <div className="prose-tight mt-8 text-base leading-7">
        {finding.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      <div className="mt-6">
        <Callout title="Caveat">{finding.caveat}</Callout>
      </div>

      <p className="mt-8">
        <Link href={cta?.href ?? "/"} className="text-accent underline underline-offset-2">
          {cta?.label ?? "Check your page"} &rarr;
        </Link>
      </p>

      <nav aria-label="Findings" className="mt-12 flex flex-wrap justify-between gap-4 border-t border-border pt-6 text-sm">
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
    </Container>
  );
}
