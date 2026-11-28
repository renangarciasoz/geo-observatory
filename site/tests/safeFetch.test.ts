import { describe, expect, it } from "vitest";
import { FetchError, isVideoHost, looksLikeChallenge, parseTargetUrl } from "@/lib/safeFetch";

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    if (err instanceof FetchError) return err.code;
    throw err;
  }
  return "none";
}

describe("parseTargetUrl", () => {
  it("adds https when the scheme is missing", () => {
    expect(parseTargetUrl("example.com/guide").toString()).toBe("https://example.com/guide");
  });

  it("keeps http and drops the fragment", () => {
    expect(parseTargetUrl("http://example.com/a#top").toString()).toBe("http://example.com/a");
  });

  it("rejects other schemes", () => {
    expect(codeOf(() => parseTargetUrl("ftp://example.com/file"))).toBe("unsupported_scheme");
    expect(codeOf(() => parseTargetUrl("file:///etc/passwd"))).toBe("unsupported_scheme");
    expect(codeOf(() => parseTargetUrl("javascript:alert(1)"))).toBe("unsupported_scheme");
  });

  it("rejects local and internal hosts", () => {
    expect(codeOf(() => parseTargetUrl("http://localhost/"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://app.localhost/"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://printer.local/"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://127.0.0.1/"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://169.254.169.254/latest/meta-data"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://[::1]/"))).toBe("blocked_address");
    expect(codeOf(() => parseTargetUrl("http://[fd00::1]/"))).toBe("blocked_address");
  });

  it("rejects non-standard ports and credentials", () => {
    expect(codeOf(() => parseTargetUrl("http://example.com:8080/"))).toBe("blocked_port");
    expect(codeOf(() => parseTargetUrl("https://example.com:80/"))).toBe("blocked_port");
    expect(codeOf(() => parseTargetUrl("https://user:pw@example.com/"))).toBe("invalid_url");
  });

  it("rejects empty and garbage input", () => {
    expect(codeOf(() => parseTargetUrl("   "))).toBe("invalid_url");
    expect(codeOf(() => parseTargetUrl("http://"))).toBe("invalid_url");
  });
});

describe("isVideoHost", () => {
  it("recognises video platforms including subdomains", () => {
    expect(isVideoHost("www.youtube.com")).toBe(true);
    expect(isVideoHost("youtu.be")).toBe(true);
    expect(isVideoHost("player.vimeo.com")).toBe(true);
    expect(isVideoHost("example.com")).toBe(false);
    expect(isVideoHost("notyoutube.com")).toBe(false);
  });
});

describe("looksLikeChallenge", () => {
  it("spots bot-challenge pages from the first 4 KB", () => {
    expect(looksLikeChallenge("<html><title>Just a moment...</title>")).toBe(true);
    expect(looksLikeChallenge("<html><body>Please verify you are a human</body>")).toBe(true);
    expect(looksLikeChallenge("<html><body><h1>Welcome</h1></body>")).toBe(false);
  });
});
