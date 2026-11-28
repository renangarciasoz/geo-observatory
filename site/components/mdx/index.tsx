/**
 * Components available inside posts (ADR 0020). The rule: a post never types
 * a number; it asks for one with <Val>, <Pct> or <CI>, which read the public
 * JSON through lib/data.ts. Charts are referenced by id. External claims go in
 * <Outside>, invented examples in <Example>.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { Callout, ChartCard } from "@/components/cards";
import { getEstimate, getNumber } from "@/lib/data";
import { ordinal } from "@/lib/format";
import { slugify } from "@/lib/posts";
import { CHARTS } from "./charts";

type Kind = "number" | "percent" | "signed" | "int" | "ordinal";

function format(v: number, digits: number, kind: Kind = "number"): string {
  if (kind === "int") return Math.round(v).toLocaleString("en-US");
  if (kind === "ordinal") return ordinal(v);
  if (kind === "percent") return `${v.toFixed(digits)}%`;
  if (kind === "signed") return `${v > 0 ? "+" : ""}${v.toFixed(digits)}`;
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** A number from a data file. `f` file name, `p` path (see lib/data.ts), `d` digits, `k` kind. */
export function Val({ f, p, d = 1, k = "number", mul = 1 }: { f: string; p: string; d?: number; k?: Kind; mul?: number }) {
  return <span className="tabular">{format(getNumber(f, p) * mul, d, k)}</span>;
}

/** An estimate with its 95% CI: "72.4% (95% CI 70.0 to 74.7)". */
export function CI({ f, p, d = 1, k = "number", unit = "" }: { f: string; p: string; d?: number; k?: "number" | "percent" | "signed"; unit?: string }) {
  const e = getEstimate(f, p);
  const main = format(e.value, d, k) + unit;
  if (e.lo === null || e.hi === null) return <span className="tabular">{main}</span>;
  return (
    <span className="tabular">
      {main} <span className="text-muted">(95% CI {format(e.lo, d, k === "percent" ? "number" : k)} to {format(e.hi, d, k === "percent" ? "number" : k)})</span>
    </span>
  );
}

/** Shorthand for a percentage estimate. */
export function Pct({ f, p, d = 1 }: { f: string; p: string; d?: number }) {
  return <CI f={f} p={p} d={d} k="percent" />;
}

export function Chart({ id }: { id: string }) {
  const chart = CHARTS[id];
  if (!chart) throw new Error(`unknown chart "${id}"`);
  return <div className="my-6">{chart()}</div>;
}

/** External claims, never mixed with our numbers. Sources with access dates come from frontmatter. */
export function Outside({ children, title = "Outside this dataset" }: { children: ReactNode; title?: string }) {
  return (
    <div className="my-6">
      <Callout variant="outside" title={title}>
        <div className="prose-tight space-y-3 text-text">{children}</div>
      </Callout>
    </div>
  );
}

/** An illustrative example written by us, labelled as such. */
export function Example({ children, title = "An example, not a real page" }: { children: ReactNode; title?: string }) {
  return (
    <div className="my-6">
      <Callout variant="neutral" title={title}>
        <div className="prose-tight space-y-3 text-text">{children}</div>
      </Callout>
    </div>
  );
}

export function Caveat({ children }: { children: ReactNode }) {
  return (
    <div className="my-6">
      <Callout variant="caveat">{children}</Callout>
    </div>
  );
}

export function NotProven({ children }: { children: ReactNode }) {
  return (
    <div className="my-6">
      <Callout variant="not-proven">{children}</Callout>
    </div>
  );
}

/** A link to the checker, styled as the one call to action. */
export function CheckLink({ children = "Check your page" }: { children?: ReactNode }) {
  return (
    <Link href="/" className="inline-flex items-center rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-on-accent no-underline hover:opacity-90">
      {children} &rarr;
    </Link>
  );
}

function H2({ children }: { children?: ReactNode }) {
  const text = typeof children === "string" ? children : Array.isArray(children) ? children.join("") : String(children);
  return (
    <h2 id={slugify(text)} className="mt-10 scroll-mt-24 text-2xl">
      {children}
    </h2>
  );
}

function H3({ children }: { children?: ReactNode }) {
  return <h3 className="mt-6 text-lg">{children}</h3>;
}

export const mdxComponents = {
  Val,
  CI,
  Pct,
  Chart,
  Outside,
  Example,
  Caveat,
  NotProven,
  CheckLink,
  ChartCard,
  h2: H2,
  h3: H3,
  p: ({ children }: { children?: ReactNode }) => <p className="my-4 leading-7">{children}</p>,
  ul: ({ children }: { children?: ReactNode }) => <ul className="my-4 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }: { children?: ReactNode }) => <ol className="my-4 list-decimal space-y-1 pl-5">{children}</ol>,
  a: ({ href = "", children }: { href?: string; children?: ReactNode }) => (
    <a href={href} className="text-accent underline underline-offset-2">
      {children}
    </a>
  ),
  strong: ({ children }: { children?: ReactNode }) => <strong className="font-semibold text-text">{children}</strong>,
  blockquote: ({ children }: { children?: ReactNode }) => <blockquote className="my-4 border-l-2 border-accent pl-4 text-muted">{children}</blockquote>,
  table: ({ children }: { children?: ReactNode }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  th: ({ children }: { children?: ReactNode }) => <th className="border-b border-border py-1.5 pr-3 text-left text-xs font-medium text-muted">{children}</th>,
  td: ({ children }: { children?: ReactNode }) => <td className="border-b border-border py-1.5 pr-3 align-top tabular">{children}</td>,
  code: ({ children }: { children?: ReactNode }) => <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
};
