"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/* Staff: set whether a consultation is medical (hair-loss care) or fashion.
   It decides which forms are required (medical adds the cranial consent). */
export default function KindSwitch({ bookingId, medical }: { bookingId: string; medical: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = async (next: boolean) => {
    if (next === medical || busy) return;
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/admin/journey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_booking_kind", bookingId, medical: next }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setErr("Couldn't change it — try again.");
    router.refresh();
  };
  return (
    <span className="adm-kind">
      <span className="adm-kind-seg" role="radiogroup" aria-label="Consultation for">
        <button type="button" role="radio" aria-checked={medical} className={medical ? "on" : ""} disabled={busy} onClick={() => set(true)}>Medical</button>
        <button type="button" role="radio" aria-checked={!medical} className={!medical ? "on" : ""} disabled={busy} onClick={() => set(false)}>Fashion</button>
      </span>
      {err ? <small role="alert">{err}</small> : null}
    </span>
  );
}
