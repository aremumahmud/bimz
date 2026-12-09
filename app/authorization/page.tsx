"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, CheckRow, RadioRow, Carried } from "@/components/forms/Fields";
import { FormDone } from "@/components/forms/FormShell";
import V5Frame from "@/components/v5/V5Frame";

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [done, setDone] = useState(false);
  const [may, setMay] = useState<string[]>([]);
  const [who, setWho] = useState("");
  const [purpose, setPurpose] = useState<string>();
  const [how, setHow] = useState<string>();
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Record the signed authorization with Bimz (append-only consent record), then confirm.
  const sign = async () => {
    if (sending || !purpose || !how) return;
    setSending(true);
    setErr(null);
    const res = await fetch("/api/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "disclosure",
        signedName: profile.fullName,
        email: profile.email,
        payload: { may, who, purpose, how, expires: "12 months from signing unless another date is set" },
      }),
    }).catch(() => null);
    setSending(false);
    if (!res || !res.ok) {
      setErr("We couldn't record your authorization just now. Please try again, or call +1 (832) 359-9658.");
      return;
    }
    patch({ disclosure: { may, who, purpose, how, signedAt: new Date().toISOString() } });
    markDone("disclosure");
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (done) return <FormDone title="Authorization recorded." body="Signing is voluntary — Bimz Hair won't refuse service, change prices or delay your order if you don't. You can cancel it in writing at any time; cancelling stops future sharing." />;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <V5Frame>
      <div className="wrap frm">
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Health Information Disclosure</div>
        <div className="docx-head">
          <div className="eyebrow">Optional — only if you ask us to share</div>
          <h1>Health Information Disclosure Authorization</h1>
          <p>Use this only if you&apos;d like Bimz Hair to share your information with someone for a reason not covered by our Notice of Privacy Practices — such as keeping a family member informed or supporting an HSA/FSA claim you&apos;re making yourself. You never need to sign this to book, attend, buy, or have us bill your plan.</p>
        </div>

        <div className="frm-sign">
          {profile.fullName ? <Carried label="Client (from your intake)" value={profile.fullName} /> : <Field label="Client full name" required><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} /></Field>}
          <Field label="Information Bimz Hair may share" required><CheckRow options={["Itemized receipt or invoice", "Description of the hair piece supplied", "Fitting measurements", "Consultation and fitting dates", "A copy of the prescription/letter I gave Bimz Hair"]} value={may} onChange={setMay} /></Field>
          <Field label="Who it may be shared with (name and contact)" required><TextInput value={who} onChange={setWho} placeholder="Name and contact" /></Field>
          <Field label="Purpose" required><RadioRow options={["Keeping a family member or caregiver informed", "An HSA, FSA or other reimbursement I'm claiming myself", "Other"]} value={purpose} onChange={setPurpose} /></Field>
          <Field label="How it may be sent" required><RadioRow options={["Email or secure electronic upload", "Mail", "Handed to me to send myself"]} value={how} onChange={setHow} /></Field>
          <p className="itx-inline-note">This authorization ends 12 months from the date you sign unless you set another date. You&apos;ll receive a copy of the signed form.</p>
          <div className="ff-two">
            <Field label="Client signature (type your name)"><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} /></Field>
            <Field label="Date"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
          {err ? <p className="itx-send-err" role="alert">{err}</p> : null}
          <button type="button" className="bkx-next" disabled={sending || !may.length || !who || !purpose || !how || !profile.fullName} onClick={sign}>
            {sending ? "Signing…" : "Sign authorization"} <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </V5Frame>
  );
}
