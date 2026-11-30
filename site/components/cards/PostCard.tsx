import type { ReactNode } from "react";
import { Card, CardBody, CardEyebrow, CardFooter, CardTitle, Tag } from "./Card";

export interface PostCardProps {
  href: string;
  title: string;
  /** One-line takeaway. */
  takeaway: string;
  tags?: string[];
  readingTime?: string;
  art?: ReactNode;
  eyebrow?: string;
  /** An explainer gets the dashed card and an "Explainer" tag, so it never reads as a data finding. */
  kind?: "finding" | "explainer";
}

/** A finding or post: illustration, tags, title, one-line takeaway, reading time. */
export function PostCard({ href, title, takeaway, tags = [], readingTime, art, eyebrow, kind = "finding" }: PostCardProps) {
  return (
    <Card href={href} as="article" tone={kind === "explainer" ? "dashed" : "default"}>
      {art && <div className="mb-3 text-text">{art}</div>}
      {eyebrow && <CardEyebrow>{eyebrow}</CardEyebrow>}
      {(tags.length > 0 || kind === "explainer") && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {kind === "explainer" && <Tag tone="accent">Explainer</Tag>}
          {tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}
      <CardTitle className="text-lg">{title}</CardTitle>
      <CardBody>{takeaway}</CardBody>
      <CardFooter className="flex items-center justify-between">
        <span className="text-accent">Read more &rarr;</span>
        {readingTime && <span>{readingTime}</span>}
      </CardFooter>
    </Card>
  );
}
