"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { REQUEST_STAGES, CLOSED_STAGES } from "@/lib/buildRequestStatus";

/* Staff controls for one estimate request: stage, name decision, client note. */
export default function RequestStatusForm({
  id, status, proposedName, nameStatus, approvedName, clientNote,
}: { id: string; status: string; proposedName?: string | null; nameStatus?: string | null; approvedName?: string | null; clientNote?: string | null }) {
  const router = useRouter();
  const [st, setSt] = useState(status || "new");
  const [ns, setNs] = useState(nameStatus || "pending_approval");
  const [an, setAn] = useState(approvedName || "");
  const [note, setNote] = useState(clientNote || "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const save = async () => {
    setState("saving");
    const res = await fetch("/api/admin/builds/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: st, ...(proposedName ? { nameStatus: ns, approvedName: ns === "changed" ? an : "" } : {}), clientNote: note }),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    if (res?.ok) router.refresh();
  };

  return (
    <div className="adm-reqform">
      <label>
        <span>Stage</span>
        <select value={st} onChange={(e) => { setSt(e.target.value); setState("idle"); }}>
          {[...REQUEST_STAGES, ...CLOSED_STAGES].map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </label>
      {proposedName ? (
        <label>
          <span>Name “{proposedName}”</span>
          <select value={ns} onChange={(e) => { setNs(e.target.value); setState("idle"); }}>
            <option value="pending_approval">Awaiting approval</option>
            <option value="approved">Approve this name</option>
            <option value="changed">Suggest a different name</option>
          </select>
        </label>
      ) : null}
      {proposedName && ns === "changed" ? (
        <label>
          <span>Suggested name</span>
          <input value={an} maxLength={60} onChange={(e) => { setAn(e.target.value); setState("idle"); }} placeholder="e.g. Sunday Glow" />
        </label>
      ) : null}
      <label className="adm-reqform-note">
        <span>Note to the client (shown in My Bimz)</span>
        <textarea rows={2} maxLength={500} value={note} onChange={(e) => { setNote(e.target.value); setState("idle"); }} placeholder="e.g. Your quote is in your inbox — reply with any questions." />
      </label>
      <div className="adm-reqform-actions">
        <button type="button" className="adm-btn" onClick={save} disabled={state === "saving"}>{state === "saving" ? "Saving…" : "Save update"}</button>
        {state === "saved" ? <span className="adm-saved">Saved · the client sees this in My Bimz</span> : null}
        {state === "error" ? <span className="adm-muted" role="alert">Couldn&apos;t save — try again.</span> : null}
      </div>
    </div>
  );
}
