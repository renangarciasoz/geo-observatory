import Link from "next/link";
import type { ReactNode } from "react";

/** Narrow text column. */
export function Container({ children, wide = false, className = "" }: { children: ReactNode; wide?: boolean; className?: string }) {
  return <div className={`mx-auto w-full px-4 sm:px-6 ${wide ? "max-w-[1040px]" : "max-w-[720px]"} ${className}`}>{children}</div>;
}

export function Section({ children, id, className = "" }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={`py-14 sm:py-20 ${className}`}>
      {children}
    </section>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-muted">{children}</span>;
}

export function Chip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-full border border-border bg-surface px-4 py-2 text-sm transition-colors hover:border-accent hover:text-accent"
    >
      {children}
    </Link>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[var(--radius-card)] border border-border bg-surface p-6 ${className}`}>{children}</div>;
}

export function LinkCard({
  href,
  title,
  children,
  tags,
  cta = "Read more",
  art,
}: {
  href: string;
  title: string;
  children: ReactNode;
  tags?: string[];
  cta?: string;
  art?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-6 transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-[var(--shadow)]"
    >
      {art && <div className="text-text">{art}</div>}
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}
      <h3 className="text-lg leading-snug">{title}</h3>
      <p className="text-sm text-muted">{children}</p>
      <span className="mt-auto pt-2 text-sm text-accent">{cta} &rarr;</span>
    </Link>
  );
}

export function Callout({ title, children, tone = "neutral" }: { title?: string; children: ReactNode; tone?: "neutral" | "warn" }) {
  return (
    <div
      role={tone === "warn" ? "status" : undefined}
      className={`rounded-[var(--radius-card)] border px-5 py-4 text-sm ${tone === "warn" ? "border-warn/40 bg-surface" : "border-border bg-surface-2"}`}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="text-muted">{children}</div>
    </div>
  );
}

export function PageTitle({ eyebrow, title, lede }: { eyebrow?: ReactNode; title: string; lede?: ReactNode }) {
  return (
    <header className="mb-10">
      {eyebrow && <p className="mb-3 text-sm text-muted">{eyebrow}</p>}
      <h1 className="text-3xl leading-tight sm:text-4xl">{title}</h1>
      {lede && <p className="mt-4 max-w-[60ch] text-lg text-muted">{lede}</p>}
    </header>
  );
}

export function Button({ children, type = "button", onClick, disabled }: { children: ReactNode; type?: "button" | "submit"; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
