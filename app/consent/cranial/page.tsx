"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, CheckRow, Consent } from "@/components/forms/Fields";
import SignaturePad from "@/components/forms/SignaturePad";
import { FormDone } from "@/components/forms/FormShell";
import V5Frame from "@/components/v5/V5Frame";

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const [discussed, setDiscussed] = useState<string[]>([]);
  const [consents, setConsents] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [mayDecline, setMayDecline] = useState(false);
  const [careAgree, setCareAgree] = useState(false);
  const [finalAck, setFinalAck] = useState(false);
  const [repRel, setRepRel] = useState("");
  const [signature, setSignature] = useState("");

  if (done) return <FormDone title="Service consent recorded." body="Thank you — this records your consent to the cranial prosthesis services you selected. It isn't a guarantee of insurance coverage or a particular outcome, and you can ask questions or decline a step at any time." />;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const canSign = careAgree && finalAck && consents.length > 0 && !!profile.fullName && !!signature;

  const submit = async () => {
    setBusy(true);
    markDone("cranial");
    try {
      await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "cranial_prosthesis",
          signedName: profile.fullName,
                  email: profile.email,
          onBehalf: repRel || (profile.completedBy === "helper" || profile.isMinor === "Yes" ? profile.helperName : undefined),
          signature,
          payload: { discussed, consents, attachments, mayDecline, careAgree, representativeRelationship: repRel || null, isMinor: profile.isMinor ?? null },
        }),
      });
    } catch { /* best-effort durable record */ }
    setBusy(false);
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <V5Frame>
      <div className="wrap frm">
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Cranial Prosthesis Service Consent</div>
        <div className="docx-head">
          <div className="eyebrow">Client consent</div>
          <h1>Cranial Prosthesis Service Consent</h1>
          <p>Please read and discuss this before your consultation or fitting. Signing confirms you consent to the services you select below.</p>
        </div>

        <div className="frm-sign">
          <div className="ff-two">
            <Field label="Client full name" required><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} placeholder="Full name" /></Field>
            <Field label="Phone or email"><TextInput value={profile.email} onChange={(v) => patch({ email: v })} placeholder="Contact" /></Field>
          </div>
        </div>

        <article className="docx-body">
          <section className="docx-sec">
            <h2>1 · Service description</h2>
            <p>A cranial prosthesis is a hair replacement system selected and fitted to help cover hair loss. Services may include consultation, scalp and hair assessment, measurements, product selection, fitting, adjustments and care education. Bimz Hair LLC does not diagnose or treat the underlying medical cause of hair loss.</p>
          </section>
          <section className="docx-sec">
            <h2>2 · Understanding of options &amp; limitations</h2>
            <p>I understand that appearance, fit, comfort, durability and styling results vary with hair system construction, scalp condition, daily activity and home care. Custom colors, textures and densities may vary slightly from samples or photos.</p>
            <p>I understand that adhesives, clips, tapes, wig grips or other attachment methods may cause discomfort or skin reactions. I will tell the specialist about allergies, sensitive skin, wounds or changes in scalp condition. I may stop a fitting or request adjustments at any time.</p>
            <Field label="I have had the opportunity to discuss:"><CheckRow options={["Fit and comfort", "Attachment methods", "Maintenance", "Alternatives"]} value={discussed} onChange={setDiscussed} /></Field>
          </section>
          <section className="docx-sec">
            <h2>3 · Your choices &amp; authorization</h2>
            <Field label="I consent to:" required><CheckRow options={["Consultation and measurements", "Fitting and routine adjustments"]} value={consents} onChange={setConsents} /></Field>
            <Field label="Attachment methods approved today"><CheckRow options={["Glueless only", "Wig grip", "Clips", "Adhesive / tape", "Discuss later"]} value={attachments} onChange={setAttachments} /></Field>
            <p className="frm-sign-lead">No photographs, videos, public marketing use or disclosure of medical information are authorized by this form — separate permission is required (see the <Link href="/photo-authorization">Photography &amp; Media Consent</Link>).</p>
            <Consent checked={mayDecline} onChange={setMayDecline}>I understand I may decline a specific step or ask questions before proceeding.</Consent>
          </section>
          <section className="docx-sec">
            <h2>4 · Care &amp; follow-up</h2>
            <p>I agree to follow the written care instructions provided for my selected system and to contact Bimz Hair LLC if I experience pain, irritation, an unexpected reaction or significant fit problems. If I have an active scalp infection, open wound or other medical concern, I may be advised to seek medical guidance before fitting.</p>
            <Consent checked={careAgree} onChange={setCareAgree}>I agree to the care and follow-up terms above. <em className="ff-req">required</em></Consent>
          </section>
          <section className="docx-sec">
            <h2>5 · Pricing &amp; insurance</h2>
            <p>Service consent is not a guarantee of insurance coverage, reimbursement, or a particular outcome. Any pricing, deposit, return, exchange or payment obligations will be addressed in separate written documents before purchase.</p>
          </section>
        </article>

        <div className="frm-sign">
          <h2>6 · Consent &amp; signature</h2>
          <p className="frm-sign-lead">I have read or had this form explained to me, had an opportunity to ask questions, and voluntarily consent to the services I selected above.</p>
          {(profile.completedBy === "helper" || profile.isMinor === "Yes") ? (
            <Field label="Representative relationship (if applicable)" hint="For a client under 18 or lacking capacity, a legally authorized representative signs."><TextInput value={repRel} onChange={setRepRel} placeholder="e.g. Parent / legal guardian" /></Field>
          ) : null}
          <div className="ff-two">
            <Field label="Signed by"><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} placeholder="Full name" /></Field>
            <Field label="Date"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
          <SignaturePad value={signature} onChange={setSignature} label="Client / representative signature" />
          <Consent checked={finalAck} onChange={setFinalAck}>I voluntarily consent to the cranial prosthesis services I selected above. <em className="ff-req">required</em></Consent>
          <button type="button" className="bkx-next" disabled={!canSign || busy} onClick={submit}>
            {busy ? "Recording…" : "Consent & sign"} <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </V5Frame>
  );
}
