"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Shipping-stage actions, posting to the shared journey endpoint. `dispatch`
// shows a carrier/tracking form; `deliver` is a single confirm button.
export default function ShippingActions({ journeyId, mode }: { journeyId: string; mode: "dispatch" | "deliver" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    await fetch("/api/admin/journey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ journeyId, ...body }),
    });
    setBusy(false);
    router.refresh();
  };

  if (mode === "deliver") {
    return (
      <button className="adm-btn" disabled={busy} onClick={() => act({ action: "mark_delivered" })}>
        {busy ? "…" : "Mark delivered"}
      </button>
    );
  }

  return (
    <div className="adm-dispatch">
      <input placeholder="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
      <input placeholder="Tracking #" value={tracking} onChange={(e) => setTracking(e.target.value)} />
      <button className="adm-btn" disabled={busy} onClick={() => act({ action: "dispatch", carrier, tracking })}>
        {busy ? "…" : "Dispatch"}
      </button>
    </div>
  );
}
