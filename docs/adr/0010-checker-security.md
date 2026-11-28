# 0010. Checker security: SSRF protection, timeouts, size limits, rate limiting

## Status

Accepted

## Context

The checker fetches any URL a visitor types, from a server inside a cloud provider. That is the textbook setup for server-side request forgery: pointing the fetcher at cloud metadata addresses, private networks, localhost, or internal ports. It is also a free proxy and a way to make the server download huge files or hang on slow hosts.

## Decision

In `site/lib/safeFetch.ts` and `site/lib/ip.ts`:

- Only `http:` and `https:`, only the default port for the scheme, no credentials in the URL, no `localhost`, `.local` or `.internal` hosts.
- Every hostname is resolved through a custom lookup that rejects any address in private, loopback, link-local, carrier-grade NAT, multicast, reserved or documentation ranges, for IPv4 and IPv6, and refuses IPv4-mapped, NAT64, 6to4 and Teredo addresses. The check runs inside the socket connect, so DNS rebinding between check and connect is not possible.
- Redirects are followed by hand, at most three, with the same checks on each hop.
- 10 seconds for the whole request, 3 MB cap on the body (the rest is dropped and the result is marked truncated), HTML content types only.
- Video hosts are refused before any request.
- 10 checks per minute per client address, in memory per instance.
- Transparent user agent naming the project.

## Consequences

- Some legitimate pages fail: sites on non-standard ports, sites that block unknown user agents, sites behind bot challenges. The results page explains each case.
- The rate limit is soft on Vercel because instances don't share memory. Good enough for abuse by hand; a shared store is in the backlog.
- Any change to the fetch path needs the SSRF tests in `site/tests` to pass.
