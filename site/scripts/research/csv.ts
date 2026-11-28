/**
 * Reads data/processed/geo_features.csv (readr output: RFC 4180, NA for
 * missing, TRUE/FALSE for logicals, a UTF-8 BOM on the first column).
 * Read-only: nothing here writes under data/processed.
 */
export type Row = Record<string, string>;

export function parseCsv(text: string): Row[] {
  const rows: string[][] = [];
  let field = "";
  let record: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      rows.push(record);
      field = "";
      record = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    rows.push(record);
  }
  const header = rows[0].map((h) => (h.charCodeAt(0) === 0xfeff ? h.slice(1) : h));
  return rows
    .slice(1)
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

export function num(row: Row, key: string): number | null {
  const v = row[key];
  if (v === undefined || v === "" || v === "NA") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function bool(row: Row, key: string): boolean | null {
  const v = row[key];
  if (v === "TRUE") return true;
  if (v === "FALSE") return false;
  return null;
}
