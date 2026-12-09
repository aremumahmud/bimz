/* Read a contacts file in the browser — CSV or Excel (.xlsx) — into rows of
   cells. No library: .xlsx is a zip of XML files, so we unzip it with the
   browser's built-in DecompressionStream and read the first sheet. */

export type Sheet = string[][];

/** CSV / TSV / semicolon-separated text → rows (handles quotes, BOM, CRLF). */
export function parseDelimited(text: string): Sheet {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: Sheet = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Minimal zip reader: returns the named entries' text. */
async function readZip(buf: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const b = new Uint8Array(buf);
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("This doesn't look like an Excel (.xlsx) file.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out = new Map<string, string>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const csize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    const lNameLen = v.getUint16(local + 26, true);
    const lExtraLen = v.getUint16(local + 28, true);
    const start = local + 30 + lNameLen + lExtraLen;
    const raw = b.subarray(start, start + csize);
    const data = method === 0 ? raw : method === 8 ? await inflateRaw(raw) : null;
    if (data) out.set(name, dec.decode(data));
  }
  return out;
}

const colIndex = (ref: string) => {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** .xlsx → rows of the first worksheet. */
export async function parseXlsx(buf: ArrayBuffer): Promise<Sheet> {
  const files = await readZip(buf, (n) => n === "xl/sharedStrings.xml" || n === "xl/workbook.xml" || n === "xl/_rels/workbook.xml.rels" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");
  const shared = files.has("xl/sharedStrings.xml")
    ? Array.from(xml(files.get("xl/sharedStrings.xml")!).getElementsByTagName("si")).map((si) => Array.from(si.getElementsByTagName("t")).map((t) => t.textContent ?? "").join(""))
    : [];
  // First sheet in workbook order (fallback: lowest-numbered sheet file).
  let sheetPath = [...files.keys()].filter((k) => k.startsWith("xl/worksheets/")).sort()[0];
  try {
    const wb = xml(files.get("xl/workbook.xml") ?? "");
    const rid = wb.getElementsByTagName("sheet")[0]?.getAttribute("r:id");
    const rels = xml(files.get("xl/_rels/workbook.xml.rels") ?? "");
    const target = Array.from(rels.getElementsByTagName("Relationship")).find((r) => r.getAttribute("Id") === rid)?.getAttribute("Target");
    if (target) {
      const path = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
      if (files.has(path)) sheetPath = path;
    }
  } catch {
    /* use fallback */
  }
  if (!sheetPath) throw new Error("No worksheet found in this file.");
  const doc = xml(files.get(sheetPath)!);
  const rows: Sheet = [];
  for (const r of Array.from(doc.getElementsByTagName("row"))) {
    const cells: string[] = [];
    for (const c of Array.from(r.getElementsByTagName("c"))) {
      const t = c.getAttribute("t");
      const vEl = c.getElementsByTagName("v")[0];
      let val = "";
      if (t === "s") val = shared[Number(vEl?.textContent ?? -1)] ?? "";
      else if (t === "inlineStr") val = Array.from(c.getElementsByTagName("t")).map((x) => x.textContent ?? "").join("");
      else val = vEl?.textContent ?? "";
      cells[colIndex(c.getAttribute("r") ?? "A")] = val.trim();
    }
    const filled = Array.from(cells, (x) => x ?? "");
    if (filled.some(Boolean)) rows.push(filled);
  }
  return rows;
}

export async function readSpreadsheet(file: File): Promise<Sheet> {
  if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
  if (/\.xls$/i.test(file.name)) throw new Error("Old .xls files aren't supported — in Excel, choose File → Save As → .xlsx or .csv.");
  return parseDelimited(await file.text());
}

/** Find the email / name columns from a header row (or by content). */
export function detectColumns(rows: Sheet): { header: boolean; email: number; name: number; first: number; last: number } {
  const head = (rows[0] ?? []).map((h) => h.toLowerCase());
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  let email = find(/e-?mail/);
  const header = email >= 0 || head.some((h) => /name/.test(h));
  if (email < 0) {
    const sample = rows.slice(0, 20);
    const width = Math.max(0, ...sample.map((r) => r.length));
    for (let c = 0; c < width && email < 0; c++) if (sample.filter((r) => /@/.test(r[c] ?? "")).length >= Math.min(2, sample.length)) email = c;
  }
  return { header, email, name: find(/^(full ?name|name|customer|contact)$/), first: find(/first/), last: find(/last|surname/) };
}
