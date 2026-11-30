// The hard stops as pure functions (design, sections 3 and 9), shared by the
// browser driver, the static driver and the tests. A hard stop is recorded by
// the driver and ends the run as "stopped_at_submit".
import { blockedHost } from "../../site/scripts/lib/render.mjs";

export const HARD_STOPS = new Set(["submit_click", "enter_in_form", "form_submit", "post"]);

/**
 * A click that would submit a form: a button or input whose effective type is
 * submit (a button in a form with no type is a submit button) or image.
 */
export function isSubmitControl({ tag, type, inForm }) {
  if (!inForm) return false;
  const t = (type ?? "").toLowerCase();
  if (tag === "button") return t !== "button" && t !== "reset";
  if (tag === "input") return t === "submit" || t === "image";
  return false;
}

/** Enter inside a form field submits it; refused. Textareas take Enter as a newline, allowed. */
export function isEnterInForm({ key, inForm, tag }) {
  if (!inForm) return false;
  const k = key.trim().toLowerCase();
  const presses = k.split(/[\s+]+/);
  if (!presses.includes("enter") && !presses.includes("return")) return false;
  return tag !== "textarea";
}

/**
 * The request policy for every request the page makes: only GET and HEAD
 * leave the browser (a POST is the hard stop at the network layer), nothing
 * to a private or metadata address, and no document navigation off the host.
 */
export function requestDecision({ method, url, isNavigation, host }) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { allow: false, reason: "invalid_url" };
  }
  if (!["http:", "https:"].includes(u.protocol)) return { allow: false, reason: "scheme" };
  const m = (method ?? "GET").toUpperCase();
  if (m !== "GET" && m !== "HEAD") return { allow: false, reason: "post", hardStop: true };
  if (blockedHost(u.hostname)) return { allow: false, reason: "private_address" };
  if (isNavigation && host && !sameSite(u.hostname, host)) return { allow: false, reason: "off_host" };
  return { allow: true, reason: "" };
}

/** www and the bare host are the same site; nothing else is. */
export function sameSite(a, b) {
  const strip = (h) => h.toLowerCase().replace(/^www\./, "");
  return strip(a) === strip(b);
}

/** Markers of a challenge page or a wall, from the status and the title (design: failure code `wall`). */
export function looksLikeWall({ status, title = "", text = "" }) {
  if ([401, 403, 429, 503].includes(status)) return true;
  const t = `${title}\n${text.slice(0, 2000)}`.toLowerCase();
  return /captcha|verify you are human|are you a robot|access denied|attention required|just a moment|cf-challenge|checking your browser/.test(t);
}
