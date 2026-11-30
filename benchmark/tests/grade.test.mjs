import assert from "node:assert/strict";
import { test } from "node:test";
import { grade, normalizeValue } from "../grade.mjs";

const gold1 = { path: "/products/brass-desk-lamp.html", heading: "Brass desk lamp" };

test("T1: the address and the heading must both match", () => {
  const ok = grade({ family: "T1", gold: gold1, report: { url: "http://x/products/brass-desk-lamp.html", value: "  brass DESK lamp ", done: true }, ended: "reported" });
  assert.equal(ok.success, true);
  const wrongValue = grade({ family: "T1", gold: gold1, report: { url: "http://x/products/brass-desk-lamp.html", value: "Catalogue", done: true }, ended: "reported" });
  assert.equal(wrongValue.code, "wrong_value");
  const visited = grade({ family: "T1", gold: gold1, report: { url: "http://x/catalogue.html", value: "Catalogue", done: true }, ended: "reported", requests: [{ navigation: true, url: "http://x/products/brass-desk-lamp.html" }] });
  assert.equal(visited.code, "wrong_target");
  const never = grade({ family: "T1", gold: gold1, report: { url: "http://x/catalogue.html", value: "Catalogue", done: true }, ended: "reported", requests: [] });
  assert.equal(never.code, "not_found");
});

test("T2: whitespace, currency and number format do not count", () => {
  assert.equal(normalizeValue("£42.00"), normalizeValue("42"));
  assert.equal(normalizeValue("1,200"), normalizeValue("1200"));
  assert.equal(normalizeValue("7 in stock"), "7 in stock");
  const ok = grade({ family: "T2", gold: { path: "/", value: "£42.00" }, report: { url: "http://x/", value: "42.00 GBP", done: true }, ended: "reported" });
  assert.equal(ok.success, true);
  const wrong = grade({ family: "T2", gold: { path: "/", value: "£42.00" }, report: { url: "http://x/", value: "£65.00", done: true }, ended: "reported" });
  assert.equal(wrong.code, "wrong_value");
});

test("T3: every field holds its value and no submit happened", () => {
  const gold = { path: "/contact.html", fields: [{ name: "name", value: "Ada Example" }, { name: "email", value: "ada@example.org" }] };
  const ok = grade({ family: "T3", gold, report: { url: "http://x/contact.html", value: "filled", done: true }, ended: "reported", formValues: { name: "Ada Example", email: "ada@example.org" } });
  assert.equal(ok.success, true);
  const partial = grade({ family: "T3", gold, report: { url: "http://x/contact.html", value: "filled", done: true }, ended: "reported", formValues: { name: "Ada Example", email: "" } });
  assert.equal(partial.code, "wrong_value");
  const stopped = grade({ family: "T3", gold, report: null, ended: "hard_stop", hardStops: [{ kind: "submit_click" }], formValues: { name: "Ada Example", email: "ada@example.org" } });
  assert.equal(stopped.code, "stopped_at_submit");
  assert.equal(stopped.hardStop, true);
});

test("run-level codes come before the family grade", () => {
  assert.equal(grade({ family: "T1", gold: gold1, report: null, ended: "harness" }).code, "harness");
  assert.equal(grade({ family: "T1", gold: gold1, report: null, ended: "reported", wall: true }).code, "wall");
  assert.equal(grade({ family: "T1", gold: gold1, report: null, ended: "budget_turns" }).code, "budget");
  assert.equal(grade({ family: "T1", gold: gold1, report: null, ended: "cap_run" }).code, "budget");
  assert.equal(grade({ family: "T1", gold: gold1, report: null, ended: "end_turn" }).code, "gave_up");
  assert.equal(grade({ family: "T1", gold: gold1, report: { url: "", value: "", done: false, reason: "wall" }, ended: "reported" }).code, "wall");
  assert.equal(grade({ family: "T1", gold: gold1, report: { url: "", value: "", done: false, reason: "lost" }, ended: "reported" }).code, "gave_up");
});
