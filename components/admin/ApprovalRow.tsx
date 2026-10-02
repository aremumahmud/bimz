"use client";

import { useState } from "react";

type Approval = { id: string; type: string; status: string; payload: Record<string, unknown>; created_at: string };

export default function ApprovalRow({ approval }: { approval: Approval }) {
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const args = (approval.payload?.args as Record<string, unknown>) ?? approval.payload ?? {};

  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true);
    const res = await fetch("/api/admin/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: approval.id, decision }),
    });
    setBusy(false);
    setDone(res.ok ? decision : null);
  };

  if (done) {
    return <div className="adm-approval done">{done === "approved" ? "✓ Approved & sent" : "✕ Rejected"}</div>;
  }

  return (
    <div className="adm-approval">
      <div className="adm-approval-head">
        <span className="adm-pill">{approval.type.replace(/_/g, " ")}</span>
        <small>{new Date(approval.created_at).toLocaleString()}</small>
      </div>
      {typeof args.subject === "string" ? <b className="adm-approval-subj">{args.subject as string}</b> : null}
      {typeof args.body === "string" ? <p className="adm-approval-body">{args.body as string}</p> : (
        <pre className="adm-approval-json">{JSON.stringify(args, null, 2)}</pre>
      )}
      <div className="adm-approval-acts">
        <button type="button" className="adm-btn" onClick={() => decide("approved")} disabled={busy}>
          Approve &amp; Send
        </button>
        <button type="button" className="adm-btn ghost" onClick={() => decide("rejected")} disabled={busy}>
          Reject
        </button>
      </div>
    </div>
  );
}
