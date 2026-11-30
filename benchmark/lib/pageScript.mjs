// The page scan the drivers run inside a document: roles, names and
// references for the elements an agent can read or act on, in the tagged
// format the Claude browser tool describes (`link "Pricing" [ref_2]`). It is
// self-contained so Playwright can serialise it into the page; the static
// driver runs it against a linkedom document. Approximate on purpose: the
// study's features come from the site's own checker, not from this scan.

/* eslint-disable no-undef */
export function pageScan(filter) {
  const INTERACTIVE = new Set(["button", "checkbox", "combobox", "link", "listbox", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio", "searchbox", "slider", "spinbutton", "switch", "tab", "textbox", "treeitem"]);
  const LANDMARKS = { nav: "navigation", main: "main", header: "banner", footer: "contentinfo", aside: "complementary", form: "form", section: "region" };
  const INPUT_ROLES = { submit: "button", button: "button", image: "button", reset: "button", checkbox: "checkbox", radio: "radio", search: "searchbox", number: "spinbutton", range: "slider" };
  const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  const canStyle = typeof getComputedStyle === "function";
  const hidden = (el) => {
    if (el.hidden || el.getAttribute("aria-hidden") === "true") return true;
    if (!canStyle) return false;
    try {
      const st = getComputedStyle(el);
      return st.display === "none" || st.visibility === "hidden";
    } catch {
      return false;
    }
  };
  const textOf = (el) => {
    let s = "";
    for (const n of el.childNodes) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        if (n.tagName === "IMG") s += " " + (n.getAttribute("alt") ?? "");
        else if (!hidden(n)) s += " " + textOf(n);
      }
    }
    return s;
  };
  const roleOf = (el) => {
    const explicit = clean(el.getAttribute("role")).split(" ")[0];
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === "a") return el.hasAttribute("href") ? "link" : "";
    if (tag === "button") return "button";
    if (tag === "input") {
      const t = (el.getAttribute("type") ?? "text").toLowerCase();
      if (t === "hidden") return "";
      return INPUT_ROLES[t] ?? "textbox";
    }
    if (tag === "select") return el.multiple ? "listbox" : "combobox";
    if (tag === "textarea") return "textbox";
    if (tag === "option") return "option";
    if (/^h[1-6]$/.test(tag)) return `heading level ${tag[1]}`;
    if (tag === "img") return "img";
    if (LANDMARKS[tag]) return LANDMARKS[tag];
    if (tag === "summary") return "button";
    if (el.hasAttribute("onclick") || (el.hasAttribute("tabindex") && el.getAttribute("tabindex") !== "-1")) return "generic";
    return "";
  };
  const labelText = (el) => {
    const byId = clean(el.getAttribute("aria-labelledby"))
      .split(" ")
      .filter(Boolean)
      .map((id) => document.getElementById(id))
      .filter(Boolean)
      .map((n) => clean(textOf(n)))
      .join(" ");
    if (byId) return byId;
    const al = clean(el.getAttribute("aria-label"));
    if (al) return al;
    if (el.id) {
      const lab = document.querySelector(`label[for="${el.id.replace(/"/g, '\\"')}"]`);
      if (lab) return clean(textOf(lab));
    }
    const wrap = el.closest ? el.closest("label") : null;
    if (wrap) return clean(textOf(wrap).replace(el.value ?? "", ""));
    return "";
  };
  const LANDMARK_ROLES = new Set(Object.values(LANDMARKS));
  const nameOf = (el, role) => {
    const tag = el.tagName.toLowerCase();
    const lab = labelText(el);
    if (lab) return lab;
    // A landmark is named only by aria-label or aria-labelledby, never by its content.
    if (LANDMARK_ROLES.has(role)) return "";
    if (["textbox", "searchbox", "combobox", "listbox", "spinbutton", "slider", "checkbox", "radio"].includes(role)) {
      return clean(el.getAttribute("placeholder") ?? el.getAttribute("title") ?? "");
    }
    if (tag === "input") return clean(el.getAttribute("value") ?? el.getAttribute("alt") ?? el.getAttribute("title") ?? "");
    if (tag === "img") return clean(el.getAttribute("alt") ?? "");
    const t = clean(textOf(el));
    if (t) return t;
    return clean(el.getAttribute("title") ?? "");
  };

  const lines = [];
  const refs = [];
  let n = 0;
  const walk = (el, depth) => {
    if (el.nodeType !== 1) return;
    const tag = el.tagName.toLowerCase();
    if (["script", "style", "noscript", "template", "svg", "head"].includes(tag)) return;
    if (hidden(el)) return;
    const role = roleOf(el);
    const interactive = INTERACTIVE.has(role) || role === "generic";
    if (role && (filter !== "interactive" || interactive)) {
      n += 1;
      const ref = `ref_${n}`;
      el.setAttribute("data-geo-ref", ref);
      const name = nameOf(el, role);
      const inForm = Boolean(el.closest && el.closest("form"));
      const type = tag === "input" || tag === "button" ? (el.getAttribute("type") ?? "").toLowerCase() : "";
      refs.push({ ref, role, name, tag, type, inForm, interactive, href: tag === "a" ? el.getAttribute("href") ?? "" : "", fieldName: el.getAttribute("name") ?? "" });
      lines.push(`${"  ".repeat(Math.min(depth, 6))}${role} "${name}" [${ref}]`);
    }
    for (const c of el.children) walk(c, role ? depth + 1 : depth);
  };
  walk(document.body ?? document.documentElement, 0);
  return { lines, refs };
}

/** Values of every field in every form, by field name (or id), for the T3 grader. */
export function formValues() {
  const out = {};
  for (const el of document.querySelectorAll("form input, form textarea, form select")) {
    const key = el.getAttribute("name") || el.id;
    if (!key) continue;
    const t = (el.getAttribute("type") ?? "").toLowerCase();
    if (t === "checkbox" || t === "radio") out[key] = el.checked ? el.value || "on" : "";
    else out[key] = el.value ?? "";
  }
  return out;
}
