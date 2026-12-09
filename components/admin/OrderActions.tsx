"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Contextual fulfilment actions for an order journey. Shows only the buttons
// valid for the current fulfilment status; each posts to /api/admin/journey.
export default function OrderActions({
  journeyId,
  fulfilment,
  hasDraft,
  hasSpec,
  price,
}: {
  journeyId: string;
  fulfilment: string;
  hasDraft: boolean;
  hasSpec: boolean;
  price: number | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/journey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ journeyId, ...body }),
    });
    const data = await res.json();
    setBusy(false);
    if (data.invoiceUrl) setMsg(data.emailed ? `Invoice emailed to ${data.emailTo}. Link: ${data.invoiceUrl}` : `Invoice created, but it couldn't be emailed${data.emailTo ? "" : " (no email on file)"} — send the client this link: ${data.invoiceUrl}`);
    else if (!res.ok) setMsg(data.error || "Failed");
    router.refresh();
  };

  return (
    <div className="adm-actions">
      {hasSpec && !hasDraft && (fulfilment === "confirmed" || fulfilment === "specification") ? (
        <button className="adm-btn" disabled={busy} onClick={() => act({ action: "create_draft_order", price })}>
          Create &amp; email payment invoice
        </button>
      ) : null}
      {(fulfilment === "supplier_pending" || fulfilment === "supplier_confirmed") ? (
        <button className="adm-btn" disabled={busy} onClick={() => act({ action: "supplier_confirmed" })}>
          Mark supplier confirmed
        </button>
      ) : null}
      {fulfilment === "supplier_confirmed" ? (
        <button className="adm-btn" disabled={busy} onClick={() => act({ action: "mark_received" })}>
          Mark product received
        </button>
      ) : null}
      {fulfilment === "quality_check" ? (
        <>
          <button className="adm-btn" disabled={busy} onClick={() => act({ action: "quality_decision", decision: "approved" })}>
            Quality: Approve
          </button>
          <button className="adm-btn ghost" disabled={busy} onClick={() => act({ action: "quality_decision", decision: "rework_required" })}>
            Rework required
          </button>
        </>
      ) : null}
      {(fulfilment === "ready_for_dispatch" || fulfilment === "approved") ? (
        <div className="adm-dispatch">
          <input placeholder="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
          <input placeholder="Tracking #" value={tracking} onChange={(e) => setTracking(e.target.value)} />
          <button className="adm-btn" disabled={busy} onClick={() => act({ action: "dispatch", carrier, tracking })}>
            Dispatch
          </button>
        </div>
      ) : null}
      {fulfilment === "dispatched" || fulfilment === "in_transit" ? (
        <button className="adm-btn" disabled={busy} onClick={() => act({ action: "mark_delivered" })}>
          Mark delivered
        </button>
      ) : null}
      {fulfilment === "delivered" ? <span className="adm-saved">Delivered · aftercare scheduled ✓</span> : null}
      {msg ? <p className="adm-note" style={{ wordBreak: "break-all" }}>{msg}</p> : null}
    </div>
  );
}
