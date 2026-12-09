"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TRACKS, columnOf, type TrackKey } from "@/lib/pipeline";

/* Booking status for one consultation / aftercare visit: a stepper for the main
   flow plus close-out actions. Moving to a status that can notify the client
   asks whether to email them (same API + rules as the pipeline board). */
export default function StatusControl({ id, track, status, clientName, clientEmail }: { id: string; track: "consultation" | "aftercare"; status: string; clientName: string; clientEmail: string | null }) {
  const router = useRouter();
  const [current, setCurrent] = useState(status);
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const cols = TRACKS[track].columns;
  const flow = cols.filter((c) => !c.closed);
  const closers = cols.filter((c) => c.closed);
  const at = flow.findIndex((c) => c.key === current);

  const ask = (to: string) => {
    if (to === current || busy) return;
    const col = columnOf(track, to);
    if (col?.email && clientEmail) setPending(to);
    else void move(to, false);
  };
  const move = async (to: string, notify: boolean) => {
    setPending(null);
    setBusy(true);
    setNote(null);
    const res = await fetch("/api/admin/pipeline/move", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ track, id, status: to, notify }) }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res || !res.ok) return setNote({ kind: "err", text: d.error || "Couldn't update the status." });
    setCurrent(to);
    const label = columnOf(track, to)?.label ?? to;
    setNote(notify && d.emailed ? { kind: "ok", text: `Moved to ${label} and ${clientName.split(" ")[0]} was emailed.` } : notify && d.emailError ? { kind: "warn", text: `Moved to ${label}, but the email didn't send (${d.emailError}).` } : { kind: "ok", text: `Moved to ${label}.` });
    router.refresh();
  };

  const closed = closers.find((c) => c.key === current);
  return (
    <div className="adm-status">
      <ol className="adm-status-steps" aria-label="Status">
        {flow.map((c, i) => (
          <li key={c.key} className={closed ? "" : i < at ? "done" : i === at ? "now" : ""}>
            <button type="button" onClick={() => ask(c.key)} disabled={busy || c.key === current} aria-current={c.key === current ? "step" : undefined}>
              <span className="adm-status-dot" aria-hidden="true">{!closed && i < at ? "✓" : i + 1}</span>
              {c.label}
            </button>
          </li>
        ))}
      </ol>
      <div className="adm-status-close">
        {closed ? <span className="adm-pill prio-critical">{closed.label}</span> : null}
        {closers.filter((c) => c.key !== current).map((c) => (
          <button key={c.key} type="button" className="adm-status-closebtn" onClick={() => ask(c.key)} disabled={busy}>Mark {c.label.toLowerCase()}</button>
        ))}
      </div>
      {note ? <p className={`adm-pipe-toast ${note.kind}`} role="status">{note.text}</p> : null}
      {pending ? (
        <div className="adm-pipe-modal" role="dialog" aria-modal="true" aria-labelledby="st-confirm">
          <button className="adm-pipe-veil" aria-label="Cancel" onClick={() => setPending(null)} />
          <div className="adm-pipe-dialog">
            <h3 id="st-confirm">Move to “{columnOf(track, pending)?.label}”?</h3>
            <p>You can email {clientName.split(" ")[0]} ({clientEmail}) to let them know.</p>
            <div className="adm-pipe-dialog-actions">
              <button type="button" className="adm-btn" onClick={() => move(pending, true)}>Move &amp; email</button>
              <button type="button" className="adm-btn ghost" onClick={() => move(pending, false)}>Move without email</button>
              <button type="button" className="adm-pipe-cancel" onClick={() => setPending(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
