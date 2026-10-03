"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const FLOW = ["requested", "confirmed", "completed", "cancelled", "no_show"] as const;

// Lifecycle control for a booking: confirm / complete / cancel / no-show.
export default function BookingStatus({ bookingId, status }: { bookingId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(status);
  const [msg, setMsg] = useState<string | null>(null);

  const set = async (next: string) => {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/journey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_booking_status", bookingId, status: next }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) { setCurrent(next); router.refresh(); }
    else setMsg(d.error || "Couldn't update status.");
  };

  return (
    <div className="adm-card">
      <h2>Status <small>({current.replace("_", " ")})</small></h2>
      <div className="adm-actions">
        {FLOW.map((s) => (
          <button key={s} className={`adm-btn ${s === current ? "" : "ghost"}`} disabled={busy || s === current} onClick={() => set(s)}>
            {s.replace("_", " ")}
          </button>
        ))}
      </div>
      {msg ? <p className="adm-note">{msg}</p> : null}
    </div>
  );
}
