"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, TextInput, RadioRow, CheckRow } from "@/components/forms/Fields";
import { FormDone } from "@/components/forms/FormShell";

export default function Page() {
  const { profile, patch, markDone } = useClient();
  const [done, setDone] = useState(false);
  const [partA, setPartA] = useState<string | undefined>(profile.photoA === "Yes" ? "Yes" : profile.photoA === "No" ? "No, thank you" : undefined);
  const [face, setFace] = useState<string>();
  const [share, setShare] = useState<string | undefined>(profile.photoBShare === "Yes" ? "Yes — I'll choose how below" : "No, thank you");
  const [what, setWhat] = useState<string[]>([]);
  const [where, setWhere] = useState<string[]>([]);

  if (done) return <FormDone title="Photo preferences saved." body="Both parts are optional and saying no to either never affects your consultation, fitting, order, price or billing. You can change your mind any time." />;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <section className="view">
      <div className="wrap frm">
        <div className="crumb"><Link href="/policies">Documents</Link> &nbsp;/&nbsp; Photo Authorization</div>
        <div className="docx-head">
          <div className="eyebrow">Optional</div>
          <h1>Photo Authorization</h1>
          <p>Two separate choices: private fitting photos, and sharing your photos or words publicly. Both are optional — saying no to either changes nothing about your care.</p>
        </div>

        <div className="frm-sign">
          <h2>Part A — Private fitting &amp; reference photos</h2>
          <p className="frm-sign-lead">Fitting photos help us check fit, match colour and record a custom order. Stored securely with your record, never posted or used for marketing, seen only by Bimpe, kept 3 years.</p>
          <Field label="Private fitting photos" required><RadioRow options={["Yes, you may take fitting photos for my private record", "No, thank you"]} value={partA} onChange={(v) => { setPartA(v); patch({ photoA: v.startsWith("Yes") ? "Yes" : "No" }); }} /></Field>
          {partA?.startsWith("Yes") ? (
            <Field label="Your face in photos"><RadioRow options={["My face may be included", "Please leave my face out where possible"]} value={face} onChange={setFace} /></Field>
          ) : null}
        </div>

        <div className="frm-sign">
          <h2>Part B — Sharing publicly</h2>
          <p className="frm-sign-lead">Many clients like to share their new look to encourage others. If that&apos;s not for you, leave it as &quot;No, thank you.&quot; We only ask after your fitting or delivery, never as part of booking.</p>
          <Field label="Would you like to share your photos or words publicly?" required><RadioRow options={["No, thank you", "Yes — I'll choose how below"]} value={share} onChange={(v) => { setShare(v); patch({ photoBShare: v.startsWith("Yes") ? "Yes" : "No" }); }} /></Field>
          {share?.startsWith("Yes") ? (
            <>
              <Field label="What may be shared"><CheckRow options={["Photos", "Video", "My written words (testimonial)"]} value={what} onChange={setWhat} /></Field>
              <Field label="Where it may appear"><CheckRow options={["Bimz Hair website", "Bimz Hair social media", "Bimz Insider emails", "Printed materials", "Paid advertising"]} value={where} onChange={setWhere} /></Field>
              <p className="itx-inline-note">You&apos;ll see and approve the final photos and any words before they&apos;re shared. You can withdraw permission at any time.</p>
            </>
          ) : null}
        </div>

        <div className="frm-sign">
          <div className="ff-two">
            <Field label="Client full name"><TextInput value={profile.fullName} onChange={(v) => patch({ fullName: v })} /></Field>
            <Field label="Date"><TextInput value={today} onChange={() => {}} /></Field>
          </div>
          <button type="button" className="bkx-next" disabled={!partA || !share} onClick={() => { markDone("photo"); setDone(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            Save my preferences <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </section>
  );
}
