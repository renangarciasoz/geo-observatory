import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/components/JsonLd";
import { PostLayout } from "@/components/PostLayout";
import { article, breadcrumbs } from "@/lib/jsonld";
import { renderPost } from "@/lib/mdx";
import { getAllPosts, getPost, toMeta } from "@/lib/posts";
import { pageMetadata } from "@/lib/siteMeta";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return pageMetadata({
    title: post.question || post.title,
    description: post.takeaway,
    path: `/posts/${post.slug}`,
    type: "article",
    published: post.published,
    modified: post.updated,
    tags: post.tags,
  });
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const all = getAllPosts();
  const body = await renderPost(post.body);
  return (
    <>
      <JsonLdScript docs={[article(toMeta(post)), breadcrumbs([{ name: "Home", path: "/" }, { name: "Posts", path: "/posts" }, { name: post.question || post.title }])]} />
      <PostLayout post={post} all={all}>
        {body}
      </PostLayout>
    </>
  );
}
