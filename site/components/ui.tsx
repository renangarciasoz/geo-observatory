/**
 * Small shared pieces that are not cards. Cards live in components/cards,
 * layout in components/layout. Re-exports keep older imports working.
 */
import Link from "next/link";
import type { ReactNode } from "react";

export { Container, Grid, PageTitle, Section } from "./layout/Container";
export { Callout, Card, Tag } from "./cards";

export function Chip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center rounded-full border border-border bg-surface px-4 py-2 text-sm transition-colors hover:border-accent hover:text-accent">
      {children}
    </Link>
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
