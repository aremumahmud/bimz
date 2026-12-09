"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { readSpreadsheet, detectColumns, type Sheet } from "@/lib/spreadsheet";

/* Staff: import existing contacts from CSV or Excel. Pick a file → check the
   columns and a preview → confirm consent → import. */

type Parsed = { rows: Sheet; header: boolean; email: number; name: number; first: number; last: number; fileName: string };
type Result = { added: number; updated: number; alreadySubscribed: number; skippedUnsubscribed: number; invalid: number };

const EMAIL_RE = /^[^@\s,;<>]+@[^@\s,;<>]+\.[a-z]{2,}$/i;

export default function SubscriberImport() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [drag, setDrag] = useState(false);

  const load = async (file: File | undefined) => {
    setErr(null);
    setResult(null);
    setParsed(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setErr("That file is over 10 MB — split it into smaller files.");
    try {
      const rows = await readSpreadsheet(file);
      if (!rows.length) return setErr("That file is empty.");
      const cols = detectColumns(rows);
      setParsed({ rows, ...cols, fileName: file.name });
      if (cols.email < 0) setErr("We couldn't find an email column — choose it below.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  };

  const body = parsed ? (parsed.header ? parsed.rows.slice(1) : parsed.rows) : [];
  const nameOf = (r: string[]) =>
    parsed && parsed.name >= 0 ? r[parsed.name] : parsed ? [parsed.first >= 0 ? r[parsed.first] : "", parsed.last >= 0 ? r[parsed.last] : ""].filter(Boolean).join(" ") : "";
  const contacts = parsed && parsed.email >= 0 ? body.map((r) => ({ email: (r[parsed.email] ?? "").trim(), name: nameOf(r) || null })) : [];
  const valid = contacts.filter((c) => EMAIL_RE.test(c.email));
  const unique = new Set(valid.map((c) => c.email.toLowerCase())).size;
  const width = parsed ? Math.max(...parsed.rows.slice(0, 20).map((r) => r.length)) : 0;
  const colLabel = (i: number) => (parsed?.header ? parsed.rows[0][i] || `Column ${i + 1}` : `Column ${i + 1}`);

  const run = async () => {
    if (!valid.length || !consent) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/newsletter/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: valid, consent }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setErr(d.error || "Import failed.");
      setResult(d);
      setParsed(null);
      setConsent(false);
      router.refresh();
    } catch {
      setErr("Network problem — please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return <button type="button" className="adm-btn" onClick={() => setOpen(true)}>Import contacts</button>;
  }

  return (
    <div className="adm-card si">
      <header className="bs-head">
        <div>
          <h2>Import contacts</h2>
          <p>Upload a CSV or Excel (.xlsx) file with an email column — a name column is optional. Exports from Shopify, Mailchimp, Google Contacts or a spreadsheet all work.</p>
        </div>
        <button type="button" className="adm-btn ghost" onClick={() => { setOpen(false); setParsed(null); setErr(null); setResult(null); }}>Close</button>
      </header>

      <label
        className={`si-drop${drag ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files?.[0]); }}
      >
        <input ref={inputRef} type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => load(e.target.files?.[0])} />
        <b>{parsed ? parsed.fileName : "Drop a file here, or click to choose"}</b>
        <small>.csv or .xlsx · up to 10 MB</small>
      </label>

      {err ? <p className="bs-msg err" role="alert">{err}</p> : null}

      {result ? (
        <div className="si-result" role="status">
          <b>Import finished.</b>
          <ul>
            <li><span>{result.added}</span> new subscribers added</li>
            {result.alreadySubscribed ? <li><span>{result.alreadySubscribed}</span> were already on the list{result.updated ? ` (${result.updated} names filled in)` : ""}</li> : null}
            {result.skippedUnsubscribed ? <li><span>{result.skippedUnsubscribed}</span> skipped — they unsubscribed before, so we won&apos;t re-add them</li> : null}
            {result.invalid ? <li><span>{result.invalid}</span> invalid emails skipped</li> : null}
          </ul>
        </div>
      ) : null}

      {parsed ? (
        <>
          <div className="si-cols">
            <label className="bs-field"><span>Email column</span>
              <select className="bd-select" value={parsed.email} onChange={(e) => { setParsed({ ...parsed, email: Number(e.target.value) }); setErr(null); }}>
                <option value={-1}>Choose…</option>
                {Array.from({ length: width }, (_, i) => <option key={i} value={i}>{colLabel(i)}</option>)}
              </select>
            </label>
            <label className="bs-field"><span>Name column (optional)</span>
              <select className="bd-select" value={parsed.name} onChange={(e) => setParsed({ ...parsed, name: Number(e.target.value), first: -1, last: -1 })}>
                <option value={-1}>{parsed.first >= 0 || parsed.last >= 0 ? "First + last name columns" : "None"}</option>
                {Array.from({ length: width }, (_, i) => <option key={i} value={i}>{colLabel(i)}</option>)}
              </select>
            </label>
            <label className="si-check"><input type="checkbox" checked={parsed.header} onChange={(e) => setParsed({ ...parsed, header: e.target.checked })} /> First row is a header</label>
          </div>

          {parsed.email >= 0 ? (
            <>
              <div className="si-stats">
                <span><b>{body.length}</b> rows</span>
                <span className="ok"><b>{unique}</b> valid emails</span>
                {contacts.length - valid.length ? <span className="warn"><b>{contacts.length - valid.length}</b> invalid or empty</span> : null}
                {valid.length - unique ? <span><b>{valid.length - unique}</b> duplicates</span> : null}
              </div>
              <div className="si-table">
                <table>
                  <thead><tr><th>Email</th><th>Name</th></tr></thead>
                  <tbody>
                    {contacts.slice(0, 8).map((c, i) => (
                      <tr key={i} className={EMAIL_RE.test(c.email) ? "" : "bad"}><td>{c.email || "—"}</td><td>{c.name || "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
                {contacts.length > 8 ? <small>…and {contacts.length - 8} more</small> : null}
              </div>

              <label className="si-consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>These people agreed to receive emails from Bimz Hair (for example, they signed up in store, at checkout or on a form). People who unsubscribed before won&apos;t be re-added, and everyone can unsubscribe from any email.</span>
              </label>
              <div className="bd-btns">
                <button type="button" className="adm-btn" disabled={busy || !consent || !valid.length} onClick={run}>
                  {busy ? "Importing…" : `Import ${unique} contact${unique === 1 ? "" : "s"}`}
                </button>
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
