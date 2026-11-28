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
}

/** A finding or post: illustration, tags, title, one-line takeaway, reading time. */
export function PostCard({ href, title, takeaway, tags = [], readingTime, art, eyebrow }: PostCardProps) {
  return (
    <Card href={href} as="article">
      {art && <div className="mb-3 text-text">{art}</div>}
      {eyebrow && <CardEyebrow>{eyebrow}</CardEyebrow>}
      {tags.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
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
