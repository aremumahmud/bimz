"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, TextInput, TextArea, RadioRow, CheckRow } from "@/components/forms/Fields";
import SignaturePad from "@/components/forms/SignaturePad";

type Data = Record<string, string | string[] | undefined>;

export default function MedicalHistoryForm() {
  const router = useRouter();
  const [d, setD] = useState<Data>({});
  const [clientSig, setClientSig] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const set = (k: string) => (v: string | string[] | boolean) => setD((p) => ({ ...p, [k]: v as string }));

  const submit = async () => {
    if (!d.clientName) { setErr("Client name is required."); return; }
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/admin/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "medical_assessment", clientName: d.clientName, data: d, clientSignature: clientSig }),
      });
      const j = await res.json();
      if (!res.ok) { setErr(j.error || "Could not save."); setBusy(false); return; }
      setDone(true);
    } catch (e) { setErr(String(e)); setBusy(false); }
  };

  if (done) {
    return (
      <div className="adm-page"><div className="adm-done-card">
        <h1>Assessment saved.</h1>
        <p>The Medical History &amp; Hair-Loss Assessment has been recorded privately.</p>
        <div className="adm-done-cta">
          <button className="adm-btn" onClick={() => router.push("/admin/forms")}>Back to forms</button>
          <button className="adm-btn ghost" onClick={() => { setD({}); setClientSig(""); setDone(false); }}>New assessment</button>
        </div>
      </div></div>
    );
  }

  return (
    <div className="adm-page adm-form-page">
      <header className="adm-head">
        <div className="crumb"><Link href="/admin/forms">Client Forms</Link> &nbsp;/&nbsp; Medical History &amp; Hair-Loss Assessment</div>
        <h1>Medical History &amp; Hair-Loss Assessment</h1>
        <p>Private consultation worksheet. Complete with the client. This form does not establish a medical diagnosis.</p>
      </header>

      <div className="adm-form-body">
        <section className="adm-form-sec">
          <div className="ff-two">
            <Field label="Client full name" required><TextInput value={d.clientName as string} onChange={set("clientName")} /></Field>
            <Field label="Date of birth"><TextInput type="date" value={d.dob as string} onChange={set("dob")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Assessment date"><TextInput type="date" value={d.assessmentDate as string} onChange={set("assessmentDate")} /></Field>
            <Field label="Phone / email"><TextInput value={d.contact as string} onChange={set("contact")} /></Field>
          </div>
        </section>

        <section className="adm-form-sec">
          <h2>1 · Reason for consultation</h2>
          <Field label="Main concern"><RadioRow options={["Thinning", "Patchy loss", "Complete loss", "Scalp coverage", "Other"]} value={d.mainConcern as string} onChange={set("mainConcern")} /></Field>
          <Field label="When did hair loss begin?"><TextInput value={d.lossBegan as string} onChange={set("lossBegan")} /></Field>
          <Field label="Pattern"><RadioRow options={["Gradual", "Sudden", "Temporary", "Ongoing", "Unknown"]} value={d.pattern as string} onChange={set("pattern")} /></Field>
          <Field label="Affected areas"><CheckRow options={["Hairline", "Crown", "Part", "Sides", "Entire scalp", "Other"]} value={d.areas as string[]} onChange={set("areas")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>2 · Health &amp; treatment history</h2>
          <p className="adm-note">Complete only what is relevant. The client may decline any optional question.</p>
          <Field label="Possible contributing factors (client-reported)"><CheckRow options={["Alopecia", "Chemotherapy", "Radiation", "Hormonal changes"]} value={d.factors as string[]} onChange={set("factors")} /></Field>
          <Field label="Other factors"><CheckRow options={["Thyroid condition", "Autoimmune condition", "Medication", "Unknown", "Other"]} value={d.otherFactors as string[]} onChange={set("otherFactors")} /></Field>
          <Field label="Relevant treatment dates / notes (optional)"><TextInput value={d.treatmentNotes as string} onChange={set("treatmentNotes")} /></Field>
          <Field label="Currently under medical care for hair loss?"><RadioRow options={["Yes", "No", "Prefer not to say"]} value={d.underCare as string} onChange={set("underCare")} /></Field>
          <Field label="Sensitive scalp, irritation, wounds or tenderness?"><RadioRow options={["Yes", "No"]} value={d.sensitiveScalp as string} onChange={set("sensitiveScalp")} /></Field>
          <Field label="Describe any scalp sensitivities, adhesive/material allergies, or comfort concerns"><TextArea value={d.sensitivityNotes as string} onChange={set("sensitivityNotes")} /></Field>
          <Field label="Existing hair / scalp products used"><CheckRow options={["Topicals", "Adhesives", "Tape", "Wig grip", "Other"]} value={d.productsUsed as string[]} onChange={set("productsUsed")} /></Field>
          <Field label="Known allergies or materials to avoid"><TextInput value={d.allergies as string} onChange={set("allergies")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>3 · Daily needs &amp; fit assessment</h2>
          <Field label="Expected wear"><RadioRow options={["Daily", "Occasional", "During treatment", "Other"]} value={d.wear as string} onChange={set("wear")} /></Field>
          <Field label="Preferred attachment"><RadioRow options={["Glueless", "Adjustable band", "Clips", "Adhesive", "Undecided"]} value={d.attachment as string} onChange={set("attachment")} /></Field>
          <Field label="Activity considerations"><CheckRow options={["Exercise", "Heat", "Head coverings", "Work", "Other"]} value={d.activity as string[]} onChange={set("activity")} /></Field>
          <Field label="Scalp comfort priority"><RadioRow options={["Very high", "High", "Standard"]} value={d.comfortPriority as string} onChange={set("comfortPriority")} /></Field>
          <Field label="Client goals, desired coverage, styling needs and other considerations"><TextArea value={d.goals as string} onChange={set("goals")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>4 · Specialist notes &amp; plan</h2>
          <p className="adm-note">Observation is for product selection and fitting only; this form does not establish a medical diagnosis.</p>
          <Field label="Observed coverage, scalp considerations, recommended options and next steps"><TextArea value={d.specialistNotes as string} onChange={set("specialistNotes")} rows={4} /></Field>
          <Field label="Referral or medical clearance recommended?"><RadioRow options={["Yes", "No", "Not assessed"]} value={d.referral as string} onChange={set("referral")} /></Field>
          <Field label="Specialist name / initials"><TextInput value={d.specialistName as string} onChange={set("specialistName")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>5 · Client acknowledgment</h2>
          <p className="adm-note">I have provided information voluntarily and understand that Bimz Hair LLC uses it to evaluate appropriate hair replacement options. I understand this is not a medical diagnosis or treatment.</p>
          <SignaturePad value={clientSig} onChange={setClientSig} label="Client signature" />
        </section>

        {err ? <p className="prep-err">{err}</p> : null}
        <div className="adm-form-actions">
          <button className="adm-btn" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Save assessment"}</button>
          <Link className="adm-btn ghost" href="/admin/forms">Cancel</Link>
        </div>
      </div>
    </div>
  );
}
