/**
 * "Check a draft": the visitor pastes HTML or plain text. It is measured in
 * memory like a fetched page and dropped (ADR 0005). Plain text gets the
 * lightest possible HTML so paragraphs and "#" headings count the way they
 * would on a published page.
 */

export const MAX_DRAFT_CHARS = 3 * 1024 * 1024;

export function looksLikeHtml(input: string): boolean {
  return /<\s*(html|body|div|p|h[1-6]|ul|ol|table|article|section|main)\b/i.test(input.slice(0, 5000));
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Blank-line separated paragraphs; lines starting with # become headings; "- " lines become list items. */
export function textToHtml(text: string): string {
  const blocks = text.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  const html: string[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    const heading = /^(#{1,6})\s+(.*)$/.exec(lines[0]);
    if (heading && lines.length === 1) {
      const level = heading[1].length;
      html.push(`<h${level}>${escapeHtml(heading[2])}</h${level}>`);
      continue;
    }
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      html.push(`<ul>${lines.map((l) => `<li>${escapeHtml(l.replace(/^[-*]\s+/, ""))}</li>`).join("")}</ul>`);
      continue;
    }
    html.push(`<p>${lines.map(escapeHtml).join(" ")}</p>`);
  }
  return html.join("\n");
}

export function draftToDocument(input: string, title: string): string {
  const body = looksLikeHtml(input) ? input : textToHtml(input);
  const safeTitle = escapeHtml(title.trim());
  if (/<\s*html\b/i.test(body)) return body;
  return `<!doctype html><html><head><title>${safeTitle}</title></head><body><article>${body}</article></body></html>`;
}
