import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLdScript } from "@/components/JsonLd";
import { Container, PageTitle } from "@/components/layout/Container";
import { PostsIndex } from "@/components/PostsIndex";
import { getNumber } from "@/lib/data";
import { breadcrumbs } from "@/lib/jsonld";
import { allTags, getAllPosts, toMeta } from "@/lib/posts";
import { pageMetadata } from "@/lib/siteMeta";

export const metadata: Metadata = pageMetadata({
  title: "What do the pages AI answers rely on have in common?",
  description: "Twelve posts, each answering one question with numbers from a dataset of AI citations across ChatGPT, Google AI Overviews and Perplexity, with confidence intervals and caveats.",
  path: "/posts",
});

export default function PostsPage() {
  const posts = getAllPosts().map(toMeta);
  const citations = getNumber("dataset_overview", "citations");
  return (
    <Container className="py-8 sm:py-12">
      <JsonLdScript docs={[breadcrumbs([{ name: "Home", path: "/" }, { name: "Posts" }])]} />
      <PageTitle
        title="Posts"
        lede={`Each post answers one question with numbers from ${citations.toLocaleString("en-US")} AI citations, confidence intervals, and what the data can't say.`}
      />
      <Suspense fallback={null}>
        <PostsIndex posts={posts} tags={allTags(posts)} />
      </Suspense>
    </Container>
  );
}
