# 0007. Next.js on Vercel: static findings pages plus one server route for the checker

## Status

Accepted

## Context

The site has two parts with different needs. The findings, methodology and about pages are static: a handful of small JSON files and charts. The checker needs a server to fetch a third-party page, which a browser can't do across origins, and to keep the SSRF rules out of the client.

## Decision

Next.js App Router with TypeScript and Tailwind, deployed on Vercel. Findings pages are static server components with small client islands for the Recharts charts. The checker is one route handler, `app/api/check/route.ts`, on the Node runtime. The results page is a client component that calls that route and renders the JSON. No database, no auth, no environment secrets.

## Consequences

- Zero-cost hosting for a static site plus one serverless function, with previews per branch.
- The route's in-memory rate limit is per instance; a shared store is a backlog item if traffic grows.
- Recharts adds client JavaScript to the four pages that use it. The format effects chart, the heatmap and the results bars are plain SVG or HTML, so they cost nothing.
- Switching hosts later means moving one function; the rest is static output.
