import type { ReactNode } from "react";
import { Card, CardBody, CardEyebrow, CardTitle, Tag } from "./Card";

export type CalloutVariant = "neutral" | "caveat" | "outside" | "not-proven" | "warn";

const VARIANT: Record<CalloutVariant, { tone: "info" | "dashed" | "warn" | "default"; eyebrow: string | null; role?: "status" }> = {
  neutral: { tone: "info", eyebrow: null },
  caveat: { tone: "info", eyebrow: "Caveat" },
  outside: { tone: "dashed", eyebrow: "Outside this dataset" },
  "not-proven": { tone: "dashed", eyebrow: "Not proven by this data" },
  warn: { tone: "warn", eyebrow: null, role: "status" },
};

/**
 * Short framed text: a caveat, a warning, an "outside this dataset" box or
 * the "not proven" block. The variant sets the eyebrow and the border; the
 * dashed ones are the two that must never be mistaken for our own numbers.
 */
export function Callout({ variant = "neutral", title, children, className = "" }: { variant?: CalloutVariant; title?: string; children: ReactNode; className?: string }) {
  const v = VARIANT[variant];
  return (
    <Card tone={v.tone} padding="tight" className={className}>
      {v.eyebrow && (
        <div className="mb-1 flex items-center justify-between gap-2">
          <CardEyebrow>{v.eyebrow}</CardEyebrow>
          {(variant === "outside" || variant === "not-proven") && <Tag>{v.eyebrow}</Tag>}
        </div>
      )}
      {title && <CardTitle as="p">{title}</CardTitle>}
      <CardBody className={`${title ? "" : "mt-0"} ${variant === "warn" ? "text-text" : ""}`}>
        <div role={v.role}>{children}</div>
      </CardBody>
    </Card>
  );
}

/** A labelled fact: eyebrow, title, body. For "how it works" steps and small explainers. */
export function InfoCard({ eyebrow, title, children, art }: { eyebrow?: ReactNode; title: string; children: ReactNode; art?: ReactNode }) {
  return (
    <Card as="li">
      {art && <div className="mb-3 text-text">{art}</div>}
      {eyebrow && <CardEyebrow className="font-mono text-accent">{eyebrow}</CardEyebrow>}
      <CardTitle>{title}</CardTitle>
      <CardBody>{children}</CardBody>
    </Card>
  );
}
