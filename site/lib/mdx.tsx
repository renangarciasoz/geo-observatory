/**
 * Renders a post body (ADR 0020) with the core MDX compiler, server side.
 *
 * `evaluate` compiles and runs the MDX in one step. It is used only on our own
 * files in content/posts, checked into this repository, never on anything a
 * visitor sends (the checker's draft mode never goes near MDX). JSX
 * expressions like `mul={100}` are needed by <Val>, so a library that strips
 * them (next-mdx-remote 6) is not an option.
 */
import { evaluate } from "@mdx-js/mdx";
import type { ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import { mdxComponents } from "@/components/mdx";

/** Compiles a post body to a React tree. Throws with the MDX error when the post does not compile. */
export async function renderPost(source: string): Promise<ReactNode> {
  const { default: Content } = await evaluate(source, { ...runtime, development: false });
  return <Content components={mdxComponents} />;
}
