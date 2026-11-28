import Link from "next/link";
import { Container, PageTitle } from "@/components/layout/Container";
import { getAllPosts } from "@/lib/posts";

/** A real 404: status 404, no redirect, links to where the content lives. */
export default function NotFound() {
  const posts = getAllPosts().slice(0, 4);
  return (
    <Container width="content" className="py-8 sm:py-12">
      <PageTitle title="There is no page here" lede="The link may be old or mistyped. The five original finding pages moved to /posts." />
      <ul className="space-y-2 text-base">
        <li>
          <Link href="/" className="text-accent underline underline-offset-2">
            Check a site
          </Link>
        </li>
        <li>
          <Link href="/posts" className="text-accent underline underline-offset-2">
            All posts
          </Link>
        </li>
        {posts.map((p) => (
          <li key={p.slug}>
            <Link href={`/posts/${p.slug}`} className="text-accent underline underline-offset-2">
              {p.question}
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
