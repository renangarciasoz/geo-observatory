import type { Metadata } from "next";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { PostsIndex } from "@/components/PostsIndex";
import { getNumber } from "@/lib/data";
import { breadcrumbs, webPage } from "@/lib/jsonld";
import { allTags, getAllPosts, toMeta } from "@/lib/posts";
import { pageMetadata } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "What do the pages AI answers rely on have in common?",
  description: "Twelve findings, each answering one question with numbers from a dataset of AI citations across ChatGPT, Google AI Overviews and Perplexity, with confidence intervals and caveats, and two explainers on how agents read and act on pages.",
  path: "/posts",
});

export default function PostsPage() {
  const posts = getAllPosts().map(toMeta);
  const citations = getNumber("dataset_overview", "citations");
  return (
    <Container className="py-8 sm:py-12">
      <JsonLdScript docs={[webPage("Posts", "/posts"), breadcrumbs([{ name: "Home", path: "/" }, { name: "Posts" }])]} />
      <PageTitle
        title="Posts"
        lede={`Each post answers one question with numbers from ${citations.toLocaleString("en-US")} AI citations, confidence intervals, and what the data can't say.`}
      />
      {/* Filters live in the URL fragment, so this page is static and has one URL (ADR 0026). */}
      <PostsIndex posts={posts} tags={allTags(posts)} />
    </Container>
  );
}
