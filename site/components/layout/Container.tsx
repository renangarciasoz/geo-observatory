import type { ReactNode } from "react";

/**
 * Layout tokens (ADR 0019). Three widths, one gutter:
 *   content  68ch   prose only
 *   wide     1280px charts, grids, side rails
 *   full     no cap
 * Everything keeps a 16 px side gutter at every width, 24 px from 640 px up.
 */
export type ContainerWidth = "content" | "wide" | "full";

const WIDTHS: Record<ContainerWidth, string> = {
  content: "max-w-[68ch]",
  wide: "max-w-[1280px]",
  full: "max-w-none",
};

export function Container({ children, width = "wide", className = "" }: { children: ReactNode; width?: ContainerWidth; className?: string }) {
  return <div className={`mx-auto w-full px-4 sm:px-6 ${WIDTHS[width]} ${className}`}>{children}</div>;
}

/** 12-column grid from 1024 px up; a single column below. */
export function Grid({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8 ${className}`}>{children}</div>;
}

export function Section({ children, id, className = "", ...rest }: { children: ReactNode; id?: string; className?: string; "aria-labelledby"?: string; "aria-label"?: string }) {
  return (
    <section id={id} className={`py-12 sm:py-16 ${className}`} {...rest}>
      {children}
    </section>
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
