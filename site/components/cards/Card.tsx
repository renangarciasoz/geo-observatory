import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The one card anatomy every card on the site shares (ADR 0019):
 *   eyebrow (small, muted) / title / body / optional footer.
 * Tokens come from globals.css: --card-radius, --card-pad, border, hover
 * lift, focus ring. Tone changes the border only, never the layout.
 */
export type CardTone = "default" | "warn" | "danger" | "info" | "dashed" | "soft";

const TONE: Record<CardTone, string> = {
  default: "border-border bg-surface",
  warn: "border-warn/50 bg-surface",
  danger: "border-warn bg-surface",
  info: "border-border bg-surface-2",
  dashed: "border-2 border-dashed border-border bg-transparent",
  soft: "border-accent/30 bg-accent-soft",
};

interface CardProps {
  children: ReactNode;
  tone?: CardTone;
  className?: string;
  /** Renders as a link; the whole card is the hit target. */
  href?: string;
  /** Link relation, e.g. "nofollow" on links to results pages (ADR 0026). */
  rel?: string;
  as?: "div" | "article" | "li" | "section";
  padding?: "normal" | "tight";
  id?: string;
}

export function Card({ children, tone = "default", className = "", href, rel, as = "div", padding = "normal", id }: CardProps) {
  const base = `card ${TONE[tone]} ${padding === "tight" ? "card-tight" : ""} ${className}`;
  if (href) {
    return (
      <Link href={href} rel={rel} className={`${base} card-interactive flex flex-col`} id={id}>
        {children}
      </Link>
    );
  }
  const Tag = as;
  return (
    <Tag className={`${base} flex flex-col`} id={id}>
      {children}
    </Tag>
  );
}

export function CardEyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs text-muted ${className}`}>{children}</p>;
}

export function CardTitle({ children, as = "h3", className = "" }: { children: ReactNode; as?: "h2" | "h3" | "h4" | "p"; className?: string }) {
  const Tag = as;
  return <Tag className={`text-base font-semibold leading-snug tracking-tight ${className}`}>{children}</Tag>;
}

export function CardBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mt-1.5 text-sm text-muted ${className}`}>{children}</div>;
}

export function CardFooter({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mt-auto pt-3 text-xs text-muted ${className}`}>{children}</div>;
}

export function Tag({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "accent" | "ok" | "warn" }) {
  const cls = {
    default: "border-border bg-surface-2 text-muted",
    accent: "border-accent/40 bg-accent-soft text-text",
    ok: "border-ok/40 bg-surface text-ok",
    warn: "border-warn/40 bg-surface text-warn",
  }[tone];
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>{children}</span>;
}
