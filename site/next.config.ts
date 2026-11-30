import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // These packages read files and open sockets. Keep them out of the bundler.
  serverExternalPackages: ["linkedom", "@mozilla/readability", "undici"],
  // The five findings moved to /posts/<slug> (ADR 0020), and two explainers were merged into two stronger ones (2026-11-30). Old links keep working (lib/legacyUrls.ts).
  async redirects() {
    return [
      ...["platforms", "seo", "length", "formats", "page-types"].map((slug) => ({ source: `/${slug}`, destination: `/posts/${slug}`, permanent: true })),
      { source: "/posts/people-and-agents", destination: "/posts/how-agents-read-your-site", permanent: true },
      { source: "/posts/what-the-checker-cannot-tell-you", destination: "/posts/webmcp-and-declaring-actions", permanent: true },
    ];
  },
  // Every indexable page has a markdown twin at its path plus .md (app/md/[...path]/route.ts).
  async rewrites() {
    return [
      { source: "/index.md", destination: "/md/index" },
      { source: "/posts/:slug.md", destination: "/md/posts/:slug" },
      { source: "/:page.md", destination: "/md/:page" },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/api/check",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
