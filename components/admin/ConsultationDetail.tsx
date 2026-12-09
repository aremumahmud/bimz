"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/* Staff: the "Brief & specification" tab.
   1) AI brief — what the client asked for, what's missing, what to ask —
      prepared from the saved design, intake and prep answers (style only).
   2) Specification — grouped, labelled fields; saving updates one draft.
   3) Confirm — agreed price, once, which starts the order. */

type Brief = { summary?: string; requested?: string[]; missingInfo?: string[]; questionsToConfirm?: string[] };
type Spec = (Record<string, string | null> & { id: string; status: string }) | null;
type Sources = { design: boolean; intake: boolean; prep: boolean; prepSent: boolean };
type Note = { tone: "ok" | "err"; text: string; link?: string } | null;

const GROUPS: { title: string; hint: string; fields: { key: string; label: string; ph: string; long?: boolean }[] }[] = [
  {
    title: "Fit",
    hint: "Measurements and cap",
    fields: [
      { key: "size", label: "Head size", ph: "e.g. 22 in · Medium" },
      { key: "cap", label: "Cap", ph: "e.g. Glueless, adjustable straps" },
    ],
  },
  {
    title: "Hair",
    hint: "How the piece looks",
    fields: [
      { key: "texture", label: "Texture", ph: "e.g. Body wave" },
      { key: "colour", label: "Colour", ph: "e.g. Natural black 1B" },
      { key: "length", label: "Length", ph: "e.g. 18 in" },
      { key: "density", label: "Density", ph: "e.g. 150%" },
    ],
  },
  {
    title: "Build",
    hint: "Construction and anything special",
    fields: [
      { key: "construction", label: "Construction", ph: "e.g. HD lace front, hand-tied part" },
      { key: "special", label: "Special instructions", ph: "Anything the maker must know — sensitivities, attachment, finishing…", long: true },
    ],
  },
];
const KEYS = GROUPS.flatMap((g) => g.fields.map((f) => f.key));

export default function ConsultationDetail({
  bookingId,
  userId,
  brief,
  spec,
  journeyId,
  sources,
}: {
  bookingId: string;
  userId: string | null;
  brief: Brief | null;
  spec: Spec;
  journeyId: string | null;
  sources: Sources;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(KEYS.map((k) => [k, (spec?.[k] as string) ?? ""])));
  const [saved, setSaved] = useState<Record<string, string>>(form);
  const [specId, setSpecId] = useState<string | null>(spec?.id ?? null);
  const [confirmed, setConfirmed] = useState(spec?.status === "confirmed");
  const [journey, setJourney] = useState<string | null>(journeyId);
  const [price, setPrice] = useState("");
  const [briefNote, setBriefNote] = useState<Note>(null);
  const [specNote, setSpecNote] = useState<Note>(null);

  const dirty = KEYS.some((k) => form[k] !== saved[k]);
  const filled = KEYS.filter((k) => form[k].trim()).length;

  const call = async (body: Record<string, unknown>, tag: string) => {
    setBusy(tag);
    try {
      const res = await fetch("/api/admin/journey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: { error: "Network problem — please try again." } };
    } finally {
      setBusy(null);
    }
  };

  const genBrief = async () => {
    setBriefNote(null);
    const r = await call({ action: "generate_brief", bookingId }, "brief");
    if (!r.ok) return setBriefNote({ tone: "err", text: r.data.error || "Couldn't prepare the brief." });
    router.refresh();
  };

  const sendPrep = async () => {
    setBriefNote(null);
    const r = await call({ action: "send_prep", bookingId }, "prep");
    if (!r.ok) return setBriefNote({ tone: "err", text: r.data.error || "Couldn't create the prep link." });
    setBriefNote(
      r.data.emailed
        ? { tone: "ok", text: r.data.reused ? "Prep form re-sent (same link as before)." : "Prep form emailed to the client." }
        : { tone: "ok", text: "Email couldn't be sent — copy this private link to the client:", link: r.data.link },
    );
    router.refresh();
  };

  const saveSpec = async () => {
    setSpecNote(null);
    const r = await call({ action: "create_spec", consultationId: bookingId, userId, specId, ...form }, "spec");
    if (!r.ok) return setSpecNote({ tone: "err", text: r.data.error || "Couldn't save." });
    setSpecId(r.data.specificationId);
    setSaved(form);
    setSpecNote({ tone: "ok", text: r.data.updated ? "Draft updated." : "Draft saved." });
  };

  const confirm = async () => {
    setSpecNote(null);
    if (dirty) return setSpecNote({ tone: "err", text: "Save your changes before confirming." });
    if (!(Number(price) > 0)) return setSpecNote({ tone: "err", text: "Enter the agreed price (more than $0)." });
    if (!window.confirm(`Confirm this specification at $${Number(price).toFixed(2)} and start the order? It can't be edited afterwards.`)) return;
    const r = await call({ action: "confirm_spec", specId, finalPrice: price, priceSource: "consultant_adjusted" }, "confirm");
    if (r.data?.journeyId) setJourney(r.data.journeyId);
    if (!r.ok) {
      if (r.status === 409 || /already confirmed/i.test(r.data.error ?? "")) setConfirmed(true);
      return setSpecNote({ tone: "err", text: r.data.error || "Couldn't confirm." });
    }
    setConfirmed(true);
    setSpecNote({ tone: "ok", text: "Confirmed — the order has started. Next, open the order and use “Create & email payment invoice” — the client gets an email with a secure payment link." });
    router.refresh();
  };

  const used = [
    { on: sources.design, label: "Saved design" },
    { on: sources.intake, label: "Intake answers" },
    { on: sources.prep, label: sources.prep ? "Prep form" : sources.prepSent ? "Prep form (not back yet)" : "Prep form (not sent)" },
  ];

  return (
    <div className="bs">
      {/* ---------- AI brief ---------- */}
      <section className="adm-card bs-card">
        <header className="bs-head">
          <div>
            <h2>Consultation brief</h2>
            <p>Prepared by AI from what the client shared. You decide the final specification.</p>
          </div>
          <div className="bs-actions">
            <button className="adm-btn ghost" disabled={busy === "brief"} onClick={genBrief}>
              {busy === "brief" ? "Preparing…" : brief?.summary ? "Refresh brief" : "Prepare brief"}
            </button>
            <button className="adm-btn" disabled={busy === "prep" || sources.prep} onClick={sendPrep} title={sources.prep ? "The client has already sent their prep form" : undefined}>
              {busy === "prep" ? "Sending…" : sources.prep ? "Prep form received" : sources.prepSent ? "Re-send prep form" : "Email prep form"}
            </button>
          </div>
        </header>

        <ul className="bs-sources" aria-label="What the brief draws on">
          {used.map((u) => <li key={u.label} className={u.on ? "on" : ""}><span aria-hidden="true">{u.on ? "✓" : "–"}</span>{u.label}</li>)}
          <li className="bs-private">Health, scalp and contact details are never sent to the AI.</li>
        </ul>

        {briefNote ? <Msg note={briefNote} /> : null}

        {brief?.summary ? (
          <div className="bs-brief">
            <p className="bs-summary">{brief.summary}</p>
            <div className="bs-cols">
              <BriefList title="They asked for" tone="ask" items={brief.requested} empty="Nothing specific yet" chips />
              <BriefList title="Still missing" tone="miss" items={brief.missingInfo} empty="Nothing obvious — confirm at the visit" />
              <BriefList title="Ask at the visit" tone="q" items={brief.questionsToConfirm} empty="No suggested questions" />
            </div>
          </div>
        ) : (
          <p className="adm-empty">No brief yet. Prepare one once the intake or prep form is in — it works best with their answers.</p>
        )}
      </section>

      {/* ---------- Specification ---------- */}
      <section className="adm-card bs-card">
        <header className="bs-head">
          <div>
            <h2>Final specification</h2>
            <p>{confirmed ? "Confirmed and locked — the order uses these details." : "Fill in what was agreed at the consultation. Saving keeps one draft you can keep editing."}</p>
          </div>
          <span className={`bs-status ${confirmed ? "ok" : specId ? "draft" : "new"}`}>{confirmed ? "Confirmed" : specId ? (dirty ? "Draft · unsaved changes" : "Draft saved") : "Not started"}</span>
        </header>

        <div className="bs-groups">
          {GROUPS.map((g) => (
            <fieldset key={g.title} className="bs-group" disabled={confirmed}>
              <legend><b>{g.title}</b><small>{g.hint}</small></legend>
              {g.fields.map((f) => (
                <label key={f.key} className={`bs-field${f.long ? " long" : ""}`}>
                  <span>{f.label}</span>
                  {f.long ? (
                    <textarea rows={3} value={form[f.key]} placeholder={f.ph} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
                  ) : (
                    <input value={form[f.key]} placeholder={f.ph} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
                  )}
                </label>
              ))}
            </fieldset>
          ))}
        </div>

        {specNote ? <Msg note={specNote} /> : null}

        {confirmed ? (
          <div className="bs-done">
            <span aria-hidden="true">✓</span>
            <p>Specification confirmed.{journey ? " The order is open — create the payment invoice there." : ""}</p>
            {journey ? <Link className="adm-btn" href={`/admin/orders/${journey}`}>Open the order →</Link> : null}
          </div>
        ) : (
          <div className="bs-foot">
            <button className="adm-btn ghost" disabled={busy === "spec" || !filled || (!dirty && Boolean(specId))} onClick={saveSpec}>
              {busy === "spec" ? "Saving…" : specId ? "Save changes" : "Save draft"}
            </button>
            <div className="bs-confirm">
              <label>
                <span>Agreed price</span>
                <span className="bs-price"><i aria-hidden="true">$</i><input inputMode="decimal" type="number" min="1" step="0.01" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!specId} /></span>
              </label>
              <button className="adm-btn" disabled={!specId || busy === "confirm"} onClick={confirm} title={!specId ? "Save the draft first" : undefined}>
                {busy === "confirm" ? "Confirming…" : "Confirm & start order"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Msg({ note }: { note: NonNullable<Note> }) {
  return (
    <p className={`bs-msg ${note.tone}`} role={note.tone === "err" ? "alert" : "status"}>
      {note.text}
      {note.link ? <code>{note.link}</code> : null}
    </p>
  );
}

function BriefList({ title, items, empty, tone, chips }: { title: string; items?: string[]; empty: string; tone: string; chips?: boolean }) {
  const list = (items ?? []).filter(Boolean);
  return (
    <div className={`bs-list ${tone}`}>
      <h3>{title}{list.length ? <span>{list.length}</span> : null}</h3>
      {!list.length ? (
        <p className="cp-none">{empty}</p>
      ) : chips ? (
        <span className="ia-tags">{list.map((x, i) => <span key={i} className="ia-tag">{x}</span>)}</span>
      ) : (
        <ul>{list.map((x, i) => <li key={i}>{x}</li>)}</ul>
      )}
    </div>
  );
}
