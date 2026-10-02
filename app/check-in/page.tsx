"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useClient } from "@/context/ClientContext";
import { Field, RadioRow, TextArea } from "@/components/forms/Fields";

export default function Page() {
  const { profile } = useClient();
  const [feel, setFeel] = useState<string>();
  const [fit, setFit] = useState<string>();
  const [look, setLook] = useState<string>();
  const [touch, setTouch] = useState<string>();
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);

  const first = (profile.preferredName || profile.fullName || "there").split(" ")[0];

  if (done) {
    return (
      <section className="view">
        <div className="wrap frm">
          <div className="bkx-done">
            <span className="bkx-done-ic" aria-hidden="true"><HugeiconsIcon icon={ArrowRight01Icon} size={40} strokeWidth={1.5} /></span>
            <h1>Thank you so much.</h1>
            <p>If you asked us to get in touch, or anything needs adjusting, Bimpe will contact you within one business day.</p>
            <div className="bkx-done-cta">
              <Link className="pdx-atc atc full" href="/photo-authorization">Share your new look (optional)</Link>
              <Link className="pdx-secondary" href="/">Back home</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="view">
      <div className="wrap frm">
        <div className="crumb"><Link href="/">Home</Link> &nbsp;/&nbsp; Five-Day Check-In</div>
        <div className="docx-head">
          <div className="eyebrow">Five days after delivery</div>
          <h1>Hi {first}, how&apos;s it going?</h1>
          <p>It&apos;s Bimpe from Bimz Hair. I hope you&apos;re enjoying your new hair — a quick minute tells me how it&apos;s going, and if anything needs adjusting we&apos;ll sort it out together.</p>
        </div>
        <div className="frm-sign">
          <Field label="How does your new hair feel to wear?" required><RadioRow options={["Very comfortable", "Mostly comfortable", "Uncomfortable"]} value={feel} onChange={setFeel} /></Field>
          <Field label="How is the fit?" required><RadioRow options={["Just right", "A little loose", "A little tight", "Not sure"]} value={fit} onChange={setFit} /></Field>
          <Field label="How do you feel about the look?" required><RadioRow options={["I love it", "Mostly happy", "Not quite right yet"]} value={look} onChange={setLook} /></Field>
          <Field label="Would you like Bimpe to get in touch?" required><RadioRow options={["Yes, please", "No, all good"]} value={touch} onChange={setTouch} /></Field>
          <Field label="Anything you'd like to tell us?" hint="Please don't include medical details."><TextArea value={note} onChange={setNote} /></Field>
          <button type="button" className="bkx-next" disabled={!feel || !fit || !look || !touch} onClick={() => { setDone(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            Send my check-in <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </section>
  );
}
