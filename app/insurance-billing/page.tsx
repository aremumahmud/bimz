"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, RadioRow, Consent, Carried } from "@/components/forms/Fields";
import { FormDone } from "@/components/forms/FormShell";
import V5Frame from "@/components/v5/V5Frame";

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof profile) => (v: string) => patch({ [k]: v });
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Record the signed billing authorization + plan details with Bimz, then confirm.
  const submit = async () => {
    if (sending) return;
    setSending(true);
    setErr(null);
    const res = await fetch("/api/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "billing",
        signedName: profile.fullName,
        email: profile.email,
        payload: {
          planType: profile.planType ?? null,
          planName: profile.planName ?? null,
          memberId: profile.memberId ?? null,
          groupNo: profile.groupNo ?? null,
          dob: profile.dob ?? null,
          financialResponsibilityAccepted: true,
        },
      }),
    }).catch(() => null);
    setSending(false);
    if (!res || !res.ok) {
      setErr("We couldn't send your billing details just now. Please try again, or call +1 (832) 359-9658.");
      return;
    }
    markDone("billing");
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (done) return <FormDone title="Billing details received." body="We'll check your coverage and give you an estimate before you order. Plans decide what they pay, so the final amount may differ. If your claim is denied, we'll help you understand your options first." />;

  return (
    <V5Frame>
      <div className="wrap frm">
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Insurance Billing</div>
        <div className="docx-head">
          <div className="eyebrow">After your consultation — only if we bill your plan</div>
          <h1>Insurance Billing &amp; Financial Responsibility</h1>
          <p>Complete this only if you&apos;d like Bimz Hair to bill your health plan or Medicaid. You don&apos;t need any documents to book or attend a consultation.</p>
        </div>

        <div className="frm-sign">
          <h2>Your plan</h2>
          {(profile.fullName || profile.dob) ? (
            <div className="itx-carried-row">
              <Carried label="Name (from your intake)" value={profile.fullName} />
              <Carried label="Date of birth" value={profile.dob} />
            </div>
          ) : null}
          {!profile.fullName ? (
            <Field label="Your full name" required><TextInput value={profile.fullName} onChange={set("fullName")} placeholder="Full name" /></Field>
          ) : null}
          <Field label="Type of plan" required><RadioRow options={["Private health insurance", "Medicaid (including a Medicaid health plan)", "Other"]} value={profile.planType} onChange={set("planType")} /></Field>
          <div className="ff-two">
            <Field label="Plan name" required><TextInput value={profile.planName} onChange={set("planName")} placeholder="Plan name" /></Field>
            <Field label="Member ID" required><TextInput value={profile.memberId} onChange={set("memberId")} placeholder="Member ID" /></Field>
          </div>
          <div className="ff-two">
            <Field label="Group number (if on your card)"><TextInput value={profile.groupNo} onChange={set("groupNo")} placeholder="Group #" /></Field>
            <Field label="Your date of birth" required><TextInput value={profile.dob} onChange={set("dob")} placeholder="MM/DD/YYYY" /></Field>
          </div>
          <div className="itx-inline-note">
            <HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.7} />
            You&apos;ll upload a photo of your insurance card (front &amp; back) and any prescription/letter securely, or show us at the studio.
          </div>
        </div>

        <div className="frm-sign">
          <h2>Billing authorization &amp; financial responsibility</h2>
          <Consent checked={profile.signedBilling} onChange={(v) => patch({ signedBilling: v })}>
            I ask Bimz Hair to bill my plan and receive payment directly, I understand the estimate and what my plan is expected to pay, and that I&apos;m responsible for any deductible, co-pay or amount not covered (for Medicaid-covered items, Bimz Hair accepts Medicaid&apos;s payment as payment in full, apart from allowed cost-sharing). <em className="ff-req">required</em>
          </Consent>
          {err ? <p className="itx-send-err" role="alert">{err}</p> : null}
          <button type="button" className="bkx-next" disabled={sending || !profile.signedBilling || !profile.planName || !profile.memberId || !profile.fullName} onClick={submit}>
            {sending ? "Sending…" : "Submit billing details"} <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </V5Frame>
  );
}
