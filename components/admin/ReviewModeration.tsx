"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Publish / reject control for a submitted review.
export default function ReviewModeration({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState(status);

  const set = async (next: string) => {
    setBusy(true);
    const res = await fetch("/api/admin/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: next }),
    });
    setBusy(false);
    if (res.ok) { setCur(next); router.refresh(); }
  };

  if (cur === "published") return <span className="adm-saved">Published ✓ <button className="adm-link" onClick={() => set("submitted")}>unpublish</button></span>;
  if (cur === "rejected") return <span className="adm-muted">Rejected <button className="adm-link" onClick={() => set("submitted")}>restore</button></span>;
  return (
    <div className="adm-actions">
      <button className="adm-btn" disabled={busy} onClick={() => set("published")}>Publish</button>
      <button className="adm-btn ghost" disabled={busy} onClick={() => set("rejected")}>Reject</button>
    </div>
  );
}
