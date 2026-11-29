"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field, TextInput, TextArea, RadioRow, CheckRow } from "@/components/forms/Fields";
import SignaturePad from "@/components/forms/SignaturePad";

type Data = Record<string, string | string[] | undefined>;

export default function WigOrderForm() {
  const router = useRouter();
  const [d, setD] = useState<Data>({});
  const [clientSig, setClientSig] = useState("");
  const [specialistSig, setSpecialistSig] = useState("");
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
        body: JSON.stringify({ type: "wig_order", clientName: d.clientName, data: d, clientSignature: clientSig, specialistSignature: specialistSig }),
      });
      const j = await res.json();
      if (!res.ok) { setErr(j.error || "Could not save."); setBusy(false); return; }
      setDone(true);
    } catch (e) { setErr(String(e)); setBusy(false); }
  };

  if (done) {
    return (
      <div className="adm-page"><div className="adm-done-card">
        <h1>Order record saved.</h1>
        <p>The Custom Wig Order &amp; Measurement form has been recorded. Separate written payment, cancellation, refund and exchange terms govern the purchase.</p>
        <div className="adm-done-cta">
          <button className="adm-btn" onClick={() => router.push("/admin/forms")}>Back to forms</button>
          <button className="adm-btn ghost" onClick={() => { setD({}); setClientSig(""); setSpecialistSig(""); setDone(false); }}>New order</button>
        </div>
      </div></div>
    );
  }

  return (
    <div className="adm-page adm-form-page">
      <header className="adm-head">
        <div className="crumb"><Link href="/admin/forms">Client Forms</Link> &nbsp;/&nbsp; Custom Wig Order &amp; Measurement</div>
        <h1>Custom Wig Order &amp; Measurement</h1>
        <p>Specification and fit record. Complete before submitting or modifying an order. This worksheet records product specifications only.</p>
      </header>

      <div className="adm-form-body">
        <section className="adm-form-sec">
          <div className="ff-two">
            <Field label="Client full name" required><TextInput value={d.clientName as string} onChange={set("clientName")} /></Field>
            <Field label="Phone / email"><TextInput value={d.contact as string} onChange={set("contact")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Date of birth"><TextInput type="date" value={d.dob as string} onChange={set("dob")} /></Field>
            <Field label="Assessment date"><TextInput type="date" value={d.assessmentDate as string} onChange={set("assessmentDate")} /></Field>
          </div>
        </section>

        <section className="adm-form-sec">
          <h2>1 · Order information</h2>
          <div className="ff-two">
            <Field label="Order / invoice number"><TextInput value={d.orderNumber as string} onChange={set("orderNumber")} /></Field>
            <Field label="Order date"><TextInput type="date" value={d.orderDate as string} onChange={set("orderDate")} /></Field>
          </div>
          <Field label="Product type"><RadioRow options={["Full cranial prosthesis", "Topper", "Fashion wig", "Other"]} value={d.productType as string} onChange={set("productType")} /></Field>
          <Field label="Order type"><RadioRow options={["Ready-to-wear", "Customized stock", "Fully custom"]} value={d.orderType as string} onChange={set("orderType")} /></Field>
          <Field label="Expected completion / delivery date (estimate)"><TextInput type="date" value={d.deliveryEstimate as string} onChange={set("deliveryEstimate")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>2 · Measurements</h2>
          <Field label="Measurement unit"><RadioRow options={["Inches", "Centimeters"]} value={d.unit as string} onChange={set("unit")} /></Field>
          <div className="ff-two">
            <Field label="Head circumference"><TextInput value={d.circumference as string} onChange={set("circumference")} /></Field>
            <Field label="Front to nape"><TextInput value={d.frontToNape as string} onChange={set("frontToNape")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Ear to ear over top"><TextInput value={d.earToEar as string} onChange={set("earToEar")} /></Field>
            <Field label="Temple to temple"><TextInput value={d.templeToTemple as string} onChange={set("templeToTemple")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Nape width"><TextInput value={d.napeWidth as string} onChange={set("napeWidth")} /></Field>
            <Field label="Front hairline to crown"><TextInput value={d.hairlineToCrown as string} onChange={set("hairlineToCrown")} /></Field>
          </div>
          <Field label="Other measurement / fit notes"><TextInput value={d.measureNotes as string} onChange={set("measureNotes")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>3 · Hair &amp; cap specifications</h2>
          <div className="ff-two">
            <Field label="Length"><TextInput value={d.length as string} onChange={set("length")} /></Field>
            <Field label="Color / shade / color reference"><TextInput value={d.color as string} onChange={set("color")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Texture / curl pattern"><TextInput value={d.texture as string} onChange={set("texture")} /></Field>
            <Field label="Density (%)"><TextInput value={d.density as string} onChange={set("density")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Parting location / style"><TextInput value={d.parting as string} onChange={set("parting")} /></Field>
            <Field label="Hairline preference"><TextInput value={d.hairline as string} onChange={set("hairline")} /></Field>
          </div>
          <Field label="Base / construction"><RadioRow options={["Lace closure", "Lace frontal", "Mono top", "Full lace", "Other"]} value={d.base as string} onChange={set("base")} /></Field>
          <Field label="Cap size"><RadioRow options={["XS", "S", "M", "L", "XL", "Custom"]} value={d.capSize as string} onChange={set("capSize")} /></Field>
          <Field label="Cap features"><CheckRow options={["Glueless", "Adjustable band", "Combs/clips", "Wig grip", "Other"]} value={d.capFeatures as string[]} onChange={set("capFeatures")} /></Field>
          <Field label="Special requests / modifications"><TextArea value={d.special as string} onChange={set("special")} /></Field>
        </section>

        <section className="adm-form-sec">
          <h2>4 · Design approval</h2>
          <p className="adm-note">Reference images are illustrative; exact matching is not guaranteed.</p>
          <Field label="Approved reference photo / swatch ID"><TextInput value={d.referenceId as string} onChange={set("referenceId")} /></Field>
          <Field label="Final approved specifications, exclusions, or important fitting notes"><TextArea value={d.finalSpecs as string} onChange={set("finalSpecs")} /></Field>
          <Field label="Client reviewed specifications"><RadioRow options={["Yes", "Changes requested"]} value={d.reviewed as string} onChange={set("reviewed")} /></Field>
          <div className="ff-two">
            <Field label="Client initials"><TextInput value={d.clientInitials as string} onChange={set("clientInitials")} /></Field>
            <Field label="Specialist initials"><TextInput value={d.specialistInitials as string} onChange={set("specialistInitials")} /></Field>
          </div>
        </section>

        <section className="adm-form-sec">
          <h2>5 · Order tracking &amp; financial reference</h2>
          <div className="ff-two">
            <Field label="Quoted product / service price"><TextInput value={d.price as string} onChange={set("price")} /></Field>
            <Field label="Currency"><TextInput value={d.currency as string} onChange={set("currency")} placeholder="USD" /></Field>
          </div>
          <div className="ff-two">
            <Field label="Deposit received"><TextInput value={d.deposit as string} onChange={set("deposit")} /></Field>
            <Field label="Balance due"><TextInput value={d.balance as string} onChange={set("balance")} /></Field>
          </div>
          <div className="ff-two">
            <Field label="Estimated fitting appointment"><TextInput value={d.fittingAppt as string} onChange={set("fittingAppt")} /></Field>
            <Field label="Delivery method"><TextInput value={d.deliveryMethod as string} onChange={set("deliveryMethod")} /></Field>
          </div>
          <p className="adm-note">This worksheet records product specifications only. Separate written payment, cancellation, refund and exchange terms govern the purchase.</p>
        </section>

        <section className="adm-form-sec">
          <h2>6 · Sign-off</h2>
          <p className="adm-note">The specifications recorded above reflect the requested order, subject to any written changes approved by both parties.</p>
          <div className="adm-sign-two">
            <SignaturePad value={clientSig} onChange={setClientSig} label="Client signature" />
            <SignaturePad value={specialistSig} onChange={setSpecialistSig} label="Specialist signature" />
          </div>
        </section>

        {err ? <p className="prep-err">{err}</p> : null}
        <div className="adm-form-actions">
          <button className="adm-btn" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Save order record"}</button>
          <Link className="adm-btn ghost" href="/admin/forms">Cancel</Link>
        </div>
      </div>
    </div>
  );
}
