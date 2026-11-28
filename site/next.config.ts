import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // These packages read files and open sockets. Keep them out of the bundler.
  serverExternalPackages: ["linkedom", "@mozilla/readability", "undici"],
  // The five findings moved to /posts/<slug> (ADR 0020). Old links keep working.
  async redirects() {
    return ["platforms", "seo", "length", "formats", "page-types"].map((slug) => ({ source: `/${slug}`, destination: `/posts/${slug}`, permanent: true }));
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
