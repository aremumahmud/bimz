"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type AuditEntry = {
  id: string;
  status: string;
  grp: string | null;
  product: string | null;
  instruction: string | null;
  hold: string | null;
  current_evidence: string | null;
  candidates: { name: string; url: string }[];
  refs: string[];
  resolution: string;
  applied_product_id: string | null;
  note: string | null;
  category: string | null;
  medical: boolean;
  category_basis: string | null;
};
export type LiveProduct = { status: string; title: string; image: string | null };

export default function AuditRow({ entry, liveById }: { entry: AuditEntry; liveById: Record<string, LiveProduct> }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [resolution, setResolution] = useState(entry.resolution);
  const [appliedId, setAppliedId] = useState(entry.applied_product_id);
  const [note, setNote] = useState(entry.note ?? "");
  const [err, setErr] = useState<string | null>(null);
  const refs = entry.refs ?? [];
  const needsChoice = !!entry.hold || refs.length > 1;
  const [chosen, setChosen] = useState<string>(entry.applied_product_id || (refs.length === 1 ? refs[0] : ""));

  const call = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(action);
    setErr(null);
    const res = await fetch("/api/admin/catalog-audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryId: entry.id, action, note, ...extra }),
    });
    const d = await res.json();
    setBusy(null);
    if (!res.ok) { setErr(d.error || "Failed"); return; }
    setResolution(d.resolution ?? resolution);
    if (d.productId) setAppliedId(d.productId);
    if (d.resolution === "pending") setAppliedId(null);
    router.refresh();
  };

  const done = resolution !== "pending";
  const isRemove = entry.status === "Remove";
  const isReview = entry.status === "Review";
  // Category designation badge: medical wins over fashion; topper/unconfirmed shown as-is.
  const cat = (entry.category || "").toLowerCase();
  const catLabel = entry.medical ? (cat.includes("fashion") ? "medical + fashion" : "medical")
    : cat.includes("fashion") ? "fashion"
    : cat.includes("topper") ? "topper"
    : cat || "unconfirmed";
  const catClass = entry.medical ? "pill-medical" : cat.includes("fashion") ? "pill-fashion" : cat.includes("topper") ? "pill-topper" : "pill-unconfirmed";

  return (
    <div className={`adm-audit ${done ? "done" : ""} ${entry.hold ? "held" : ""}`}>
      <div className="adm-audit-main">
        <div className="adm-audit-top">
          <span className="adm-audit-id">{entry.id}</span>
          <b>{entry.product}</b>
          <span className={`adm-pill ${catClass}`} title={entry.category_basis || undefined}>{catLabel}</span>
          <span className={`adm-pill res-${resolution}`}>{resolution}</span>
        </div>
        <p className="adm-audit-instruction">{entry.instruction}</p>
        {entry.hold ? <p className="adm-audit-hold">⚠ Hold — {entry.hold}</p> : null}
        {entry.current_evidence ? <p className="adm-audit-evidence">{entry.current_evidence}</p> : null}

        {/* Candidate products with live Shopify status */}
        <div className="adm-audit-cands">
          {(entry.candidates ?? []).map((c, i) => {
            const ref = refs[i];
            const live = ref ? liveById[ref] : undefined;
            return (
              <label key={i} className={`adm-audit-cand ${chosen === ref ? "on" : ""}`}>
                {needsChoice && isRemove ? (
                  <input type="radio" name={`c-${entry.id}`} checked={chosen === ref} onChange={() => setChosen(ref)} disabled={done} />
                ) : null}
                {live?.image ? <img src={live.image} alt="" /> : <span className="adm-audit-noimg" />}
                <span className="adm-audit-cand-meta">
                  <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a>
                  <small>
                    {ref ? `#${ref}` : "no ref"}
                    {live ? <> · <b className={`live-${live.status?.toLowerCase()}`}>{live.status}</b></> : " · not matched live"}
                  </small>
                </span>
              </label>
            );
          })}
        </div>

        <input className="adm-audit-note" placeholder="Note / variant resolution…" value={note} onChange={(e) => setNote(e.target.value)} />
        {err ? <p className="prep-err">{err}</p> : null}
      </div>

      <div className="adm-audit-actions">
        {isRemove ? (
          resolution === "unpublished" ? (
            <button className="adm-btn ghost" disabled={busy !== null} onClick={() => call("republish", { productId: appliedId })}>
              {busy === "republish" ? "…" : "Re-publish"}
            </button>
          ) : (
            <button
              className="adm-btn"
              disabled={busy !== null || (needsChoice && !chosen)}
              title={needsChoice && !chosen ? "Choose the exact variant first" : undefined}
              onClick={() => call("unpublish", needsChoice ? { productId: chosen } : {})}
            >
              {busy === "unpublish" ? "…" : "Unpublish"}
            </button>
          )
        ) : null}

        {entry.status === "Update" ? (
          <>
            {entry.candidates?.[0]?.url ? <a className="adm-btn ghost" href={entry.candidates[0].url} target="_blank" rel="noreferrer">Open</a> : null}
            <button className="adm-btn" disabled={busy !== null} onClick={() => call("mark", { resolution: "updated" })}>{busy ? "…" : "Mark updated"}</button>
          </>
        ) : null}

        {entry.status === "Keep" ? (
          <button className="adm-btn" disabled={busy !== null} onClick={() => call("mark", { resolution: "kept" })}>{busy ? "…" : "Acknowledge"}</button>
        ) : null}

        {entry.status === "Uncertain" ? (
          <button className="adm-btn ghost" disabled={busy !== null} onClick={() => call("mark", { resolution: "skipped" })}>{busy ? "…" : "Mark reviewed"}</button>
        ) : null}

        {isReview ? (
          <>
            {entry.candidates?.[0]?.url ? <a className="adm-btn ghost" href={entry.candidates[0].url} target="_blank" rel="noreferrer">Open</a> : null}
            <button className="adm-btn" disabled={busy !== null} onClick={() => call("mark", { resolution: "updated" })}>{busy ? "…" : "Mark matched"}</button>
            <button className="adm-btn ghost" disabled={busy !== null} onClick={() => call("mark", { resolution: "skipped" })}>{busy ? "…" : "Skip"}</button>
          </>
        ) : null}

        {done ? <button className="adm-btn ghost" disabled={busy !== null} onClick={() => call("mark", { resolution: "pending" })}>Reset</button> : null}
      </div>
    </div>
  );
}
