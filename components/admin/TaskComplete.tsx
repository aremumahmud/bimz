"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// "Mark done" control for a follow-up task.
export default function TaskComplete({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const complete = async () => {
    setBusy(true);
    const res = await fetch("/api/admin/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "done" }),
    });
    setBusy(false);
    if (res.ok) { setDone(true); router.refresh(); }
  };

  if (done) return <span className="adm-saved">Done ✓</span>;
  return (
    <button className="adm-btn ghost" disabled={busy} onClick={complete}>
      {busy ? "…" : "Mark done"}
    </button>
  );
}
