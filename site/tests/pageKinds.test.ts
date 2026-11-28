import { describe, expect, it } from "vitest";
import { pageKind } from "@/lib/pageKinds";
import { classifyQuestion } from "@/lib/questionTypes";
import { pageKey } from "@/lib/siteUrls";

describe("page kinds (ADR 0023)", () => {
  it("marks legal, contact, account and index pages as utility, with the rule that matched", () => {
    for (const p of ["/privacy-policy/", "/terms-conditions", "/ccpa-request", "/do-not-sell-my-personal-information/", "/contact-us/", "/about-us/", "/glossary", "/login", "/cart", "/blog/", "/posts", "/tag/loans/", "/blog/page/2/"]) {
      const k = pageKind(`https://a.com${p}`);
      expect(k.kind, p).toBe("utility");
      expect(k.reason, p).toBeTruthy();
    }
  });

  it("keeps the home page, articles and product pages as content", () => {
    for (const p of ["/", "/blog/how-apr-works/", "/personal-loans/", "/posts/length", "/methodology"]) expect(pageKind(`https://a.com${p}`).kind, p).toBe("content");
    expect(pageKind("not a url").kind).toBe("content");
  });
});

describe("question types, same rules as the dataset pipeline", () => {
  it("classifies the common shapes", () => {
    expect(classifyQuestion("How do I get a loan?")).toBe("how_to");
    expect(classifyQuestion("Personal loan vs credit card")).toBe("comparison");
    expect(classifyQuestion("What are the types of loans?")).toBe("list");
    expect(classifyQuestion("Which lender is fastest?")).toBe("which");
    expect(classifyQuestion("Why is my APR high?")).toBe("why");
    expect(classifyQuestion("What is APR?")).toBe("what_is");
    expect(classifyQuestion("Should I consolidate my debt?")).toBe("opinion");
    expect(classifyQuestion("loan rates 2026")).toBe("other");
  });
});

describe("page identity in a site run", () => {
  it("ignores scheme, www and a trailing slash, keeps the query", () => {
    expect(pageKey("https://www.a.com/bad-credit-loans/")).toBe(pageKey("http://a.com/bad-credit-loans"));
    expect(pageKey("https://a.com/")).toBe(pageKey("https://A.com"));
    expect(pageKey("https://a.com/p?x=1")).not.toBe(pageKey("https://a.com/p?x=2"));
    expect(pageKey("nope")).toBe("nope");
  });
});
