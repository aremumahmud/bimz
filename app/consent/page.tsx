"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, Consent } from "@/components/forms/Fields";
import { FormDone } from "@/components/forms/FormShell";
import V5Frame from "@/components/v5/V5Frame";

const INCLUDES = [
  "A conversation about what you're looking for, your lifestyle and what matters most.",
  "Measuring your head to recommend the right cap size and fit.",
  "Trying on hair pieces and cap styles, if you'd like.",
  "Guidance on style, colour, length, density and everyday care.",
  "If you choose to go ahead, agreeing the details of a ready-made or custom piece.",
];
const NOT = [
  "We are not a medical provider and do not diagnose, treat or advise on medical conditions or the cause of hair loss.",
  "Our recommendations are about hair pieces, fit, comfort and care only — not medical advice.",
  "We do not cut, colour or treat your natural hair, and do not glue, tape or sew hair to your scalp.",
  "Where we bill a health plan, we cannot promise what it will pay; we check coverage with you before you order.",
];

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [signed, setSigned] = useState(false);

  if (signed) return <FormDone title="Consent recorded." body="Thank you — this confirms you understand what the consultation involves. It doesn't commit you to buying anything, and you can pause or stop at any time." />;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <V5Frame>
      <div className="wrap frm">
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Consultation &amp; Fitting Consent</div>
        <div className="docx-head">
          <div className="eyebrow">Consultation &amp; fitting</div>
          <h1>Consultation &amp; Fitting Consent</h1>
          <p>Please read this before your consultation. Signing confirms you understand what it involves — it does not commit you to buying anything.</p>
        </div>

        <article className="docx-body">
          <section className="docx-sec"><h2>What your consultation includes</h2><ul>{INCLUDES.map((x, i) => <li key={i}>{x}</li>)}</ul></section>
          <section className="docx-sec"><h2>What Bimz Hair does not do</h2><ul>{NOT.map((x, i) => <li key={i}>{x}</li>)}</ul></section>
          <section className="docx-sec"><h2>Your comfort &amp; privacy</h2><p>In-person consultations take place in our private Frisco or Oakville studio; fitting involves gentle contact with your head, and we explain as we go. You'll wear a fresh wig cap for every try-on. You can ask us to pause or stop at any time, and you're welcome to bring a support person. Fitting photos are taken only if you agree on the separate <Link href="/photo-authorization">Photo Authorization</Link>.</p></section>
        </article>

        <div className="frm-sign">
          <h2>Signature</h2>
          <p className="frm-sign-lead">I&apos;ve read this consent, had the chance to ask questions, and agree to take part in a wig consultation and fitting on these terms.</p>
          <div className="ff-two">
            <Field label="Client full name" required><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} placeholder="Full name" /></Field>
            <Field label="Date"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
          {profile.completedBy === "helper" ? (
            <>
              <Field label="Signing on behalf of the client — your name and relationship" required><TextInput value={profile.helperName} onChange={(v) => patch({ helperName: v })} placeholder="Name and relationship" /></Field>
              <Consent checked={profile.repAuthority} onChange={(v) => patch({ repAuthority: v })}>I confirm I have the authority to sign for the client. <em className="ff-req">required</em></Consent>
            </>
          ) : null}
          {profile.isMinor === "Yes" ? (
            <Field label="Parent or legal guardian name (client is under 18)" required><TextInput value={profile.helperName} onChange={(v) => patch({ helperName: v })} placeholder="Guardian name and signature" /></Field>
          ) : null}
          <Consent checked={profile.signedConsultConsent} onChange={(v) => patch({ signedConsultConsent: v })}>I agree to take part in a consultation and fitting on these terms, and I understand I can pause or stop at any time. <em className="ff-req">required</em></Consent>
          <button type="button" className="bkx-next" disabled={!profile.signedConsultConsent || !profile.fullName} onClick={async () => {
            markDone("consent");
            // Record a durable, timestamped signature (append-only) — not just the mutable flag.
            try {
              await fetch("/api/consent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "consult_fitting",
                  signedName: profile.fullName,
                  email: profile.email,
                  onBehalf: profile.completedBy === "helper" || profile.isMinor === "Yes" ? profile.helperName : undefined,
                  payload: { repAuthority: profile.repAuthority ?? null, isMinor: profile.isMinor ?? null },
                }),
              });
            } catch { /* flag already set; record is best-effort */ }
            setSigned(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}>
            Agree &amp; sign <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </V5Frame>
  );
}
