"use client";

import { useEffect } from "react";
import { detectModelContext, registerCheckUrl } from "@/lib/webmcp";

/**
 * Registers the check_url WebMCP tool after load, only when the browser has
 * the API (docs/seo-geo.md, EXPERIMENT). Renders nothing; without the API it
 * does nothing, so the page is identical either way.
 */
export function WebMcpTools() {
  useEffect(() => {
    registerCheckUrl(detectModelContext(typeof window === "undefined" ? undefined : window), (input) => fetch(input, { cache: "no-store" }));
  }, []);
  return null;
}
