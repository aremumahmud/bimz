"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, RadioRow, CheckRow, Consent } from "@/components/forms/Fields";
import SignaturePad from "@/components/forms/SignaturePad";
import { FormDone } from "@/components/forms/FormShell";
import V5Frame from "@/components/v5/V5Frame";

const USES = [
  "A · Private client file (secure internal records, fitting comparisons, follow-up care)",
  "B · Insurance / claims (my insurer, claims administrator or authorized billing partners)",
  "C · Referring clinician (my named treating / referring physician or clinic)",
  "D · Private consultations (anonymized examples shown to prospective clients one-to-one)",
  "E · Professional presentations (anonymized examples to physicians / referral professionals)",
  "F · Public marketing (Bimz Hair website, Google Business Profile, brochures, ads, displays)",
  "G · Social media (Bimz Hair Instagram, TikTok, Facebook and other business accounts)",
  "H · Client testimonial (my written / spoken comments alongside approved images or video)",
];
const RECORD = ["Still photographs", "Video clips (including my voice, if recorded)", "Before-and-after comparisons", "Close-ups of hairline, scalp or hair-loss areas"];

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const [permit, setPermit] = useState<string>();
  const [record, setRecord] = useState<string[]>([]);
  const [uses, setUses] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState("");
  const [face, setFace] = useState<string>();
  const [voice, setVoice] = useState<string>();
  const [name, setName] = useState<string>();
  const [diagnosis, setDiagnosis] = useState<string>();
  const [expiry, setExpiry] = useState<string>();
  const [expiryDetail, setExpiryDetail] = useState("");
  const [contactFirst, setContactFirst] = useState(false);
  const [ack, setAck] = useState(false);
  const [signature, setSignature] = useState("");

  if (done) return <FormDone title="Media consent recorded." body="Thank you. Only the choices you marked are authorized — anything unchecked is not granted. Saying no to marketing never affects your consultation, fitting, order or billing, and you can withdraw permission in writing at any time." />;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const permitted = permit === "Yes";
  // If they don't permit photography, they can still sign the "No" + acknowledgment.
  const canSign = !!permit && ack && !!profile.fullName && !!signature && (!permitted || uses.length > 0);

  const submit = async () => {
    setBusy(true);
    markDone("photo");
    patch({ photoA: permitted ? "Yes" : "No" });
    try {
      await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "photo",
          signedName: profile.fullName,
                  email: profile.email,
          onBehalf: profile.completedBy === "helper" || profile.isMinor === "Yes" ? profile.helperName : undefined,
          signature,
          payload: {
            permit, record, approvedUses: uses, exclusions: exclusions || null,
            face: face ?? null, voice: voice ?? null, name: name ?? null, diagnosis: diagnosis ?? null,
            expiry: expiry ?? null, expiryDetail: expiryDetail || null, contactBeforeNewCampaign: contactFirst, isMinor: profile.isMinor ?? null,
          },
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
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Photography &amp; Media Consent</div>
        <div className="docx-head">
          <div className="eyebrow">Optional · you may accept or decline each use</div>
          <h1>Photography, Video &amp; Media Consent</h1>
          <p>Please read carefully. You may accept or decline each optional use separately. Refusing marketing photography will not prevent you from receiving consultations or purchasing products. Unchecked permissions are <b>not</b> granted.</p>
        </div>

        <div className="frm-sign">
          <h2>1 · Client &amp; record details</h2>
          <div className="ff-two">
            <Field label="Client full legal name" required><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} placeholder="Full name" /></Field>
            <Field label="Date of consultation"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
        </div>

        <div className="frm-sign">
          <h2>2 · What may be recorded</h2>
          <Field label="I understand Bimz Hair may request the following (choose any):"><CheckRow options={RECORD} value={record} onChange={setRecord} /></Field>
        </div>

        <div className="frm-sign">
          <h2>3 · Permission to take images</h2>
          <Field label="Do you permit photographs / video?" required><RadioRow options={["Yes", "No"]} value={permit} onChange={setPermit} /></Field>
          <p className="frm-sign-lead">If photography is necessary for a particular insurance claim or other service, staff will explain the requirement and available alternatives before proceeding. This form does not guarantee insurance coverage.</p>
        </div>

        {permitted ? (
          <>
            <div className="frm-sign">
              <h2>4 · Approved uses — select each one you allow</h2>
              <CheckRow options={USES} value={uses} onChange={setUses} />
              <Field label="Specific exclusions, approved platforms, named clinician, or other limits"><TextInput value={exclusions} onChange={setExclusions} placeholder="Optional" /></Field>
            </div>

            <div className="frm-sign">
              <h2>5 · Identity &amp; sensitive details</h2>
              <p className="frm-sign-lead">These apply only to the uses you approved above.</p>
              <Field label="My face"><RadioRow options={["May be shown", "Must be cropped, blurred or concealed"]} value={face} onChange={setFace} /></Field>
              <Field label="My voice"><RadioRow options={["May be included", "Must not be included"]} value={voice} onChange={setVoice} /></Field>
              <Field label="My name"><RadioRow options={["My first name may be used", "No name or identifying details"]} value={name} onChange={setName} /></Field>
              <Field label="My diagnosis / hair-loss cause"><RadioRow options={["May be described", "Do NOT disclose my diagnosis or medical history"]} value={diagnosis} onChange={setDiagnosis} /></Field>
            </div>

            <article className="docx-body">
              <section className="docx-sec"><h2>6 · Editing &amp; accuracy</h2><p>Bimz Hair may crop, resize, adjust lighting or remove distracting background details, but must not materially change the appearance of my hair loss, hairline, prosthesis fit, or results. Before-and-after images use reasonably comparable angles and lighting. No misleading claims or results are authorized.</p></section>
              <section className="docx-sec"><h2>7 · Privacy, storage &amp; public sharing</h2><p>Bimz Hair will restrict access to private records to authorized personnel and service providers. Public posts can be copied, saved, shared, indexed or reposted by others, and Bimz Hair may not be able to retrieve them after publication. Images shared with insurers or clinicians are limited to the approved purpose. No promise of absolute security is made.</p></section>
              <section className="docx-sec"><h2>8 · Authorization for health information</h2><p>To the extent photographs, videos, captions or related details constitute protected health information, I authorize Bimz Hair LLC to disclose the items I selected above to the recipients/audiences I approved, solely for those purposes. Information disclosed to public or non-HIPAA recipients may no longer be protected by HIPAA. This authorization is voluntary; treatment, payment and eligibility for benefits are not conditioned on signing an optional marketing authorization.</p></section>
            </article>

            <div className="frm-sign">
              <h2>9 · Duration &amp; withdrawal</h2>
              <Field label="Authorization expires"><RadioRow options={["One year after signature", "On a specific date", "Upon a specific event"]} value={expiry} onChange={setExpiry} /></Field>
              {expiry && expiry !== "One year after signature" ? (
                <Field label={expiry === "On a specific date" ? "Date" : "Event"}><TextInput value={expiryDetail} onChange={setExpiryDetail} /></Field>
              ) : null}
              <p className="frm-sign-lead">I may revoke this authorization at any time by sending a signed written request. Revocation applies to future uses, not to disclosures already made in reliance on it. Bimz Hair cannot guarantee removal of copies already shared, printed, downloaded or reposted by third parties.</p>
            </div>

            <div className="frm-sign">
              <h2>10 · Compensation &amp; choice</h2>
              <Consent checked={contactFirst} onChange={setContactFirst}>I would like Bimz Hair to contact me for separate approval before any new public campaign or use outside the selections above.</Consent>
              <p className="frm-sign-lead">I understand I will receive no payment or royalties for the approved uses unless separately agreed in writing.</p>
            </div>
          </>
        ) : null}

        <div className="frm-sign">
          <h2>11 · Signature &amp; acknowledgment</h2>
          <p className="frm-sign-lead">I have had an opportunity to ask questions, understand that I can decline optional uses, and authorize only the choices I marked. Unchecked permissions are NOT granted.</p>
          {(profile.completedBy === "helper" || profile.isMinor === "Yes") ? (
            <Field label="If representative, relationship / legal authority"><TextInput value={profile.helperName} onChange={(v) => patch({ helperName: v })} placeholder="Name and relationship" /></Field>
          ) : null}
          <div className="ff-two">
            <Field label="Printed name"><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} placeholder="Full name" /></Field>
            <Field label="Date signed"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
          <SignaturePad value={signature} onChange={setSignature} label="Client / representative signature" />
          <Consent checked={ack} onChange={setAck}>I authorize only the choices I marked above; unchecked permissions are not granted. <em className="ff-req">required</em></Consent>
          <button type="button" className="bkx-next" disabled={!canSign || busy} onClick={submit}>
            {busy ? "Recording…" : "Save & sign"} <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </V5Frame>
  );
}
