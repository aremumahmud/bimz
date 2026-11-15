"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Applies the audit's auto-ready removals (single candidate, no hold) in one pass,
// each a reversible unpublish → Draft. Confirms first; shows the result inline.
export default function BulkRemoveButton({ ready }: { ready: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setErr(null);
    setConfirming(false);
    try {
      const res = await fetch("/api/admin/catalog-audit/bulk", { method: "POST" });
      const d = await res.json();
      if (!res.ok) { setErr(d.error || "Bulk apply failed."); return; }
      setMsg(`Unpublished ${d.applied} to Draft · ${d.skipped} skipped${d.failed ? ` · ${d.failed} failed` : ""}. Each can be re-published per-row.`);
      router.refresh();
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (ready === 0) return null;

  return (
    <div className="adm-bulk">
      {!confirming ? (
        <button className="adm-btn" disabled={busy} onClick={() => setConfirming(true)}>
          {busy ? "Applying…" : `Apply ${ready} ready removal${ready === 1 ? "" : "s"}`}
        </button>
      ) : (
        <span className="adm-bulk-confirm">
          Unpublish {ready} product{ready === 1 ? "" : "s"} to Draft (reversible)?
          <button className="adm-btn" disabled={busy} onClick={run}>{busy ? "Applying…" : "Yes, apply"}</button>
          <button className="adm-btn ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
        </span>
      )}
      {msg ? <p className="adm-note">{msg}</p> : null}
      {err ? <p className="prep-err">{err}</p> : null}
    </div>
  );
}
