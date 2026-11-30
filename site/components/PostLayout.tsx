import Link from "next/link";
import type { ReactNode } from "react";
import { Callout, Card, CardBody, CardTitle, StatCard } from "@/components/cards";
import { FindingSpot } from "@/components/illustrations";
import { Container, Grid } from "@/components/layout/Container";
import { dataFileTitle } from "@/lib/dataFiles";
import { keyNumbers } from "@/lib/keyNumbers";
import type { Post, PostMeta } from "@/lib/posts";
import { AUTHOR, DATA_LICENSE_URL, DATA_URL } from "@/lib/siteMeta";

/**
 * Post layout (ADR 0019). From 1024 px: sticky table of contents on the
 * left (2 columns), the article in the middle (7), a sticky right rail (3)
 * with key numbers, the checker and related posts. Below that: one column,
 * the table of contents in a disclosure.
 */
export function PostLayout({ post, all, children }: { post: Post; all: PostMeta[]; children: ReactNode }) {
  const index = all.findIndex((p) => p.slug === post.slug);
  const prev = all[index - 1];
  const next = all[index + 1];
  const stats = keyNumbers(post.slug);
  const related = all.filter((p) => p.slug !== post.slug && p.tags.some((t) => post.tags.includes(t))).slice(0, 3);
  const fallback = all.filter((p) => p.slug !== post.slug).slice(0, 3);
  const relatedPosts = related.length ? related : fallback;

  const tocList = (
    <ol className="space-y-1.5 text-sm">
      {post.toc.map((t) => (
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
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link href="/" className="hover:text-text">
              Home
            </Link>
          </li>
          <li aria-hidden="true">&rsaquo;</li>
          <li>
            <Link href="/posts" className="hover:text-text">
              Posts
            </Link>
          </li>
          <li aria-hidden="true">&rsaquo;</li>
          <li aria-current="page" className="truncate">
            {post.question || post.title}
          </li>
        </ol>
      </nav>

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

        <article className="min-w-0 lg:col-span-7" data-kind={post.kind}>
          <div className="flex items-start gap-4">
            <div className="hidden shrink-0 text-text sm:block">
              <FindingSpot slug={post.slug} className="h-16 w-auto" />
            </div>
            <div className="min-w-0">
              <p className="text-sm text-muted">{post.question}</p>
              <h1 className="mt-1 text-3xl leading-tight sm:text-4xl">{post.title}</h1>
              <p className="mt-3 text-lg text-muted">{post.takeaway}</p>
              <p className="mt-3 text-sm text-muted">
                By{" "}
                <Link href={AUTHOR.path} rel="author" className="text-text underline underline-offset-2">
                  {AUTHOR.name}
                </Link>
                {post.published && (
                  <>
                    <span className="mx-2">&middot;</span>
                    Published <time dateTime={post.published}>{post.published}</time>
                  </>
                )}
                {post.updated && post.updated !== post.published && (
                  <>
                    <span className="mx-2">&middot;</span>
                    Updated <time dateTime={post.updated}>{post.updated}</time>
                  </>
                )}
                <span className="mx-2">&middot;</span>
                {post.readingTime}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {post.kind === "explainer" && (
                  <span className="rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-xs text-text" title="An explainer: how something works, with sourced outside claims. Not a finding from the citation dataset.">
                    Explainer
                  </span>
                )}
                {/* The fragment keeps the tag out of the crawlable URL: every chip is a link to /posts (ADR 0026). */}
                {post.tags.map((t) => (
                  <Link key={t} href={`/posts#tag=${encodeURIComponent(t)}`} className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-muted hover:text-text">
                    {t}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {post.kind === "explainer" && (
            <div className="mt-6 max-w-[68ch]">
              <Callout variant="not-proven" title="An explainer, not a finding">
                This post explains how something works, with every outside claim linked and dated. Nothing in it was measured on the citation dataset, and nothing here says that agent readiness changes whether a page is cited.
              </Callout>
            </div>
          )}
          <div className="post-body mt-6 max-w-[68ch] text-base">{children}</div>

          {stats.length > 0 && (
            <section id="key-numbers" className="mt-10 scroll-mt-24 lg:hidden">
              <h2 className="mb-3 text-xl">Key numbers</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {stats.map((s) => (
                  <StatCard key={s.label} {...s} />
                ))}
              </div>
            </section>
          )}

          {post.sources.length > 0 && (
            <section id="sources" className="mt-10 max-w-[68ch] scroll-mt-24">
              <h2 className="text-xl">Sources</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
                {post.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} className="text-accent underline underline-offset-2">
                      {s.title}
                    </a>
                    <span className="text-muted"> · accessed {s.accessed}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-muted">
                {post.kind === "explainer" ? (
                  <>
                    Every outside claim above links to its source, with the date it was checked. The tree previews are generated from this site&apos;s own pages by the same rules as the checker, not typed by hand. No number comes from the citation dataset.{" "}
                  </>
                ) : (
                  <>
                    Numbers from: {post.data.map((d) => dataFileTitle(d).toLowerCase()).join(", ")}, all{" "}
                    <Link href="/methodology#data" className="underline underline-offset-2">
                      open to download
                    </Link>
                    .{" "}
                  </>
                )}
                Source data:{" "}
                <a href={DATA_URL} className="underline underline-offset-2">
                  GEO Citation Lab
                </a>
                ,{" "}
                <a href={DATA_LICENSE_URL} className="underline underline-offset-2">
                  CC BY 4.0
                </a>
                . Method:{" "}
                <Link href="/methodology" className="underline underline-offset-2">
                  methodology
                </Link>
                .
              </p>
            </section>
          )}

          <nav aria-label="Posts" className="mt-12 flex flex-wrap justify-between gap-4 border-t border-border pt-6 text-sm">
            {prev ? (
              <Link href={`/posts/${prev.slug}`} className="text-muted hover:text-text">
                &larr; {prev.question}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={`/posts/${next.slug}`} className="text-muted hover:text-text">
                {next.question} &rarr;
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </article>

        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-6 space-y-4">
            {stats.length > 0 && (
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
            )}
            <Card tone="soft" padding="tight">
              <CardTitle as="p">Check your page</CardTitle>
              <CardBody>See where a URL stands on this and the other findings.</CardBody>
              <Link href="/" className="mt-3 inline-flex w-fit items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent hover:opacity-90">
                Check a page
              </Link>
            </Card>
            <section aria-labelledby="rail-related">
              <h2 id="rail-related" className="mb-2 text-xs uppercase tracking-wide text-muted">
                Related
              </h2>
              <ul className="space-y-2">
                {relatedPosts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/posts/${p.slug}`} className="flex items-center gap-2 text-sm text-muted hover:text-text">
                      <FindingSpot slug={p.slug} className="h-6 w-auto shrink-0 text-text" />
                      <span>{p.question}</span>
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
