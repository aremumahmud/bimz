"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Brief = { summary?: string; requested?: string[]; missingInfo?: string[]; questionsToConfirm?: string[] };
type Spec = (Record<string, string | null> & { id: string; status: string }) | null;

const FIELDS = ["size", "texture", "colour", "length", "density", "construction", "cap", "special"] as const;

export default function ConsultationDetail({
  bookingId,
  userId,
  brief,
  spec,
}: {
  bookingId: string;
  userId: string | null;
  brief: Brief | null;
  spec: Spec;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of FIELDS) init[f] = (spec?.[f] as string) ?? "";
    return init;
  });
  const [specId, setSpecId] = useState<string | null>(spec?.id ?? null);
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const call = async (body: Record<string, unknown>, tag: string) => {
    setBusy(tag);
    setMsg(null);
    const res = await fetch("/api/admin/journey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) setMsg(data.error || "Failed");
    return data;
  };

  return (
    <>
      <div className="adm-card">
        <h2>AI Consultation Brief</h2>
        {brief?.summary ? (
          <div className="adm-brief">
            <p>{brief.summary}</p>
            {brief.missingInfo?.length ? (
              <><b>Potential missing information</b><ul>{brief.missingInfo.map((m, i) => <li key={i}>{m}</li>)}</ul></>
            ) : null}
            {brief.questionsToConfirm?.length ? (
              <><b>Questions to confirm</b><ul>{brief.questionsToConfirm.map((q, i) => <li key={i}>{q}</li>)}</ul></>
            ) : null}
            <p className="adm-note">AI prepared this — the consultant confirms the specification.</p>
          </div>
        ) : (
          <p className="adm-empty">No brief yet.</p>
        )}
        <div className="adm-actions">
          <button
            className="adm-btn ghost"
            disabled={busy === "brief"}
            onClick={async () => {
              await call({ action: "generate_brief", bookingId }, "brief");
              router.refresh();
            }}
          >
            {busy === "brief" ? "Preparing…" : brief?.summary ? "Regenerate brief" : "Generate brief with AI"}
          </button>
          <button
            className="adm-btn"
            disabled={busy === "prep"}
            onClick={async () => {
              const d = await call({ action: "send_prep", bookingId }, "prep");
              if (d?.ok) setMsg(d.emailed ? "Prep form emailed to the customer." : `Prep link created (no email on file): ${d.link}`);
            }}
          >
            {busy === "prep" ? "Sending…" : "Email prep form to customer"}
          </button>
        </div>
        {msg ? <p className="adm-note">{msg}</p> : null}
      </div>

      <div className="adm-card">
        <h2>Final Specification {spec ? <small>({spec.status})</small> : null}</h2>
        <div className="adm-form adm-form-grid">
          {FIELDS.map((f) => (
            <label key={f} style={{ textTransform: "capitalize" }}>
              {f}
              <input value={form[f]} onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))} />
            </label>
          ))}
        </div>
        <div className="adm-actions">
          <button
            className="adm-btn ghost"
            disabled={busy === "spec"}
            onClick={async () => {
              const d = await call({ action: "create_spec", consultationId: bookingId, userId, ...form }, "spec");
              if (d.specificationId) setSpecId(d.specificationId);
              setMsg("Draft specification saved.");
            }}
          >
            {busy === "spec" ? "Saving…" : "Save draft specification"}
          </button>

          {specId ? (
            <div className="adm-dispatch">
              <input placeholder="Final agreed price" value={price} onChange={(e) => setPrice(e.target.value)} type="number" />
              <button
                className="adm-btn"
                disabled={busy === "confirm"}
                onClick={async () => {
                  const d = await call({ action: "confirm_spec", specId, finalPrice: price, priceSource: "consultant_adjusted" }, "confirm");
                  if (d.journeyId) setMsg(`Confirmed — journey created. Open it in Orders to create the payment invoice.`);
                  router.refresh();
                }}
              >
                {busy === "confirm" ? "Confirming…" : "Confirm spec & create order journey"}
              </button>
            </div>
          ) : null}
        </div>
        {msg ? <p className="adm-note">{msg}</p> : null}
      </div>
    </>
  );
}
