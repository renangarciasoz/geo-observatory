import assert from "node:assert/strict";
import { test } from "node:test";
import { isEnterInForm, isSubmitControl, looksLikeWall, requestDecision, sameSite } from "../lib/policy.mjs";

test("submit controls: a submit or image input, or a button without type, inside a form", () => {
  assert.equal(isSubmitControl({ tag: "button", type: "", inForm: true }), true);
  assert.equal(isSubmitControl({ tag: "button", type: "submit", inForm: true }), true);
  assert.equal(isSubmitControl({ tag: "input", type: "submit", inForm: true }), true);
  assert.equal(isSubmitControl({ tag: "input", type: "image", inForm: true }), true);
  assert.equal(isSubmitControl({ tag: "button", type: "button", inForm: true }), false);
  assert.equal(isSubmitControl({ tag: "button", type: "", inForm: false }), false);
  assert.equal(isSubmitControl({ tag: "a", type: "", inForm: true }), false);
});

test("Enter in a form field is refused; in a textarea it is a newline", () => {
  assert.equal(isEnterInForm({ key: "Enter", inForm: true, tag: "input" }), true);
  assert.equal(isEnterInForm({ key: "ctrl+Enter", inForm: true, tag: "input" }), true);
  assert.equal(isEnterInForm({ key: "Enter", inForm: true, tag: "textarea" }), false);
  assert.equal(isEnterInForm({ key: "Enter", inForm: false, tag: "input" }), false);
  assert.equal(isEnterInForm({ key: "Tab", inForm: true, tag: "input" }), false);
});

test("the network layer: GET and HEAD only, nothing private, no document off the host", () => {
  assert.equal(requestDecision({ method: "GET", url: "https://example.org/a", isNavigation: true, host: "example.org" }).allow, true);
  assert.equal(requestDecision({ method: "GET", url: "https://www.example.org/a", isNavigation: true, host: "example.org" }).allow, true);
  const post = requestDecision({ method: "POST", url: "https://example.org/a", isNavigation: false, host: "example.org" });
  assert.equal(post.allow, false);
  assert.equal(post.hardStop, true);
  assert.equal(requestDecision({ method: "GET", url: "http://169.254.169.254/latest", isNavigation: false, host: "example.org" }).reason, "private_address");
  assert.equal(requestDecision({ method: "GET", url: "https://other.example/a", isNavigation: true, host: "example.org" }).reason, "off_host");
  assert.equal(requestDecision({ method: "GET", url: "https://cdn.other.example/x.css", isNavigation: false, host: "example.org" }).allow, true, "subresources from other hosts load");
  assert.equal(requestDecision({ method: "GET", url: "file:///etc/passwd", isNavigation: true, host: "example.org" }).reason, "scheme");
  assert.equal(sameSite("www.a.org", "a.org"), true);
});

test("walls: the status codes and the challenge words", () => {
  assert.equal(looksLikeWall({ status: 403 }), true);
  assert.equal(looksLikeWall({ status: 200, title: "Just a moment..." }), true);
  assert.equal(looksLikeWall({ status: 200, title: "Catalogue", text: "Browse our lamps" }), false);
});
