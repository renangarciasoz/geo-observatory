import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, PageTitle } from "@/components/layout/Container";
import { PostsIndex } from "@/components/PostsIndex";
import { allTags, getAllPosts, toMeta } from "@/lib/posts";

export const metadata: Metadata = {
  title: "Posts",
  description: "What a dataset of 23,000 AI citations says about the pages ChatGPT, Google AI Overviews and Perplexity rely on.",
};

export default function PostsPage() {
  const posts = getAllPosts().map(toMeta);
  return (
    <Container className="py-8 sm:py-12">
      <PageTitle title="Posts" lede="Each post answers one question with numbers from the data, confidence intervals, and what we can't say." />
      <Suspense fallback={null}>
        <PostsIndex posts={posts} tags={allTags(posts)} />
      </Suspense>
    </Container>
  );
}
