"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, CheckmarkCircle02Icon, Calendar03Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useClient, type ClientProfile } from "@/context/ClientContext";
import { useAuth } from "@/context/AuthContext";
import { readBuild } from "@/lib/wigBuilder";
import { isMedicalPath, hasHealthAnswers } from "@/lib/formStatus";
import { Field, TextInput, TextArea, RadioRow, CheckRow, Consent, Carried } from "@/components/forms/Fields";
import V5Frame from "@/components/v5/V5Frame";

export default function IntakeView() {
  const { user } = useAuth();
  const { profile, patch, markDone, ready } = useClient();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);

  // Send the intake to Bimz (staff-only record + inbox notice) before showing "done".
  const submitIntake = async () => {
    if (sending) return;
    setSending(true);
    setSendErr(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          acks: {
            privacy: !!profile.ackPrivacy,
            privacyAt: profile.ackPrivacyAt,
            healthUse: hasHealthAnswers(profile) ? !!profile.ackHealthUse : null,
            accuracy: !!profile.ackAccuracy,
          },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendErr(d.error || "We couldn't send your answers just now. Please try again.");
        setSending(false);
        return;
      }
    } catch {
      setSendErr("We couldn't reach the server. Please check your connection and try again.");
      setSending(false);
      return;
    }
    setSending(false);
    markDone("intake");
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Seed style from a saved wig build if we don't have it yet (no double entry).
  useEffect(() => {
    if (!ready || profile.styleTexture || profile.styleLength) return;
    const b = readBuild();
    if (!b) return;
    const tex = /wave/i.test(b.style) ? "Wavy" : /curl|bounce/i.test(b.style) ? "Curly" : "Straight";
    const len = b.lengthInches <= 10 ? "Short" : b.lengthInches <= 16 ? "Chin to shoulder" : b.lengthInches <= 22 ? "Past the shoulder" : "Long";
    patch({ styleTexture: tex, styleLength: len });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const set = (k: keyof ClientProfile) => (v: string | string[] | boolean) => patch({ [k]: v } as Partial<ClientProfile>);
  const medical = isMedicalPath(profile.lookingFor);

  // §6: health sections only appear on the medical pathway.
  const steps = useMemo(() => {
    const s: { key: string; label: string }[] = [
      { key: "about", label: "About you" },
      { key: "goal", label: "Your goal" },
    ];
    if (medical) s.push({ key: "hair", label: "Your hair today" }, { key: "scalp", label: "Scalp comfort" });
    s.push({ key: "style", label: "Experience & style" }, { key: "pay", label: "Budget & paying" });
    if (medical) s.push({ key: "cover", label: "Insurance & prescription" });
    s.push({ key: "send", label: "Before you send" });
    return s;
  }, [medical]);
  const current = steps[Math.min(step, steps.length - 1)].key;

  // Deep link to a section, e.g. /intake?step=style (My Bimz → "Update measurements").
  const [jumped, setJumped] = useState(false);
  useEffect(() => {
    if (jumped || !ready) return;
    setJumped(true);
    const want = new URLSearchParams(window.location.search).get("step");
    const i = want ? steps.findIndex((s) => s.key === want) : -1;
    if (i > 0) setStep(i);
  }, [ready, steps, jumped]);

  const next = () => { setStep((s) => Math.min(steps.length - 1, s + 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const back = () => setStep((s) => Math.max(0, s - 1));

  // §5.2: "None"/"Unsure" are exclusive of the materials.
  const toggleSensitivity = (v: string[]) => {
    const last = v[v.length - 1];
    if (last === "None that I know of" || last === "Unsure") patch({ sensitivities: [last] });
    else patch({ sensitivities: v.filter((x) => x !== "None that I know of" && x !== "Unsure") });
  };

  // §1.5 → 1.4 required; §11 required consents
  const contactPhone = profile.contactMethod === "Text message" || profile.contactMethod === "Phone call";
  const aboutValid = !!profile.fullName && !!profile.email && !!profile.contactMethod && !!profile.isMinor && (!contactPhone || !!profile.mobile) && (profile.completedBy !== "helper" || (!!profile.helperName && !!profile.helperRelationship && !!profile.helperContact));
  const insurance = profile.payment?.some((p) => ["My health insurance", "Medicaid", "Using HSA or FSA funds"].includes(p));
  const canSubmit = !!profile.ackPrivacy && !!profile.ackAccuracy && (!hasHealthAnswers(profile) || !!profile.ackHealthUse);

  if (done) {
    return (
      <V5Frame>
        <div className="wrap itx">
          <div className="bkx-done">
            <span className="bkx-done-ic" aria-hidden="true"><HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} strokeWidth={1.5} /></span>
            <h1>Thank you — this really helps.</h1>
            <p>Your answers are saved to your Bimz account and shared only with your consultant. You can edit them any time before your appointment, and we&apos;ll never ask you to enter them again.</p>
            <div className="bkx-done-cta">
              <Link className="pdx-atc atc full" href="/consent">Next: sign your consent</Link>
              {user ? <Link className="pdx-secondary" href="/profile?tab=consultations">Back to My Bimz</Link> : <Link className="pdx-secondary" href="/">Back home</Link>}
            </div>
          </div>
        </div>
      </V5Frame>
    );
  }

  return (
    <V5Frame>
      <div className="wrap itx">
        <div className="crumb"><Link href="/booking"><HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} /> Back to booking</Link></div>
        <div className="itx-head">
          <div className="eyebrow">{medical ? "Medical & hair-loss consultations" : "Consultation intake"}</div>
          <h1>Help us prepare for you.</h1>
          <p>These questions help us prepare so our time together is about you, not paperwork. Most are optional. Bimz Hair helps you choose, fit and care for hair pieces — we do not diagnose or treat, and we never ask for medical records.</p>
        </div>

        {profile.appointmentType || profile.appointmentWhen ? (
          <div className="itx-appt">
            <HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.7} />
            <span>Your appointment: <b>{profile.appointmentType ?? "consultation"}</b>{profile.appointmentWhen ? ` · ${profile.appointmentWhen}` : ""} — carried from your booking.</span>
          </div>
        ) : null}

        <div className="itx-progress" aria-hidden="true">
          {steps.map((s, i) => <span key={s.key} className={`itx-seg${i < step ? " done" : ""}${i === step ? " now" : ""}`} />)}
        </div>
        <p className="itx-stepname">Step {step + 1} of {steps.length} · {steps[step]?.label}</p>

        <div className="itx-card2">
          {current === "about" ? (
            <div className="itx-fields">
              {user ? <div className="itx-prefill"><HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.7} /> We&apos;ve carried these over from your account — just check they&apos;re right.</div> : null}
              <div className="ff-two">
                <Field label="Full name" required><TextInput value={profile.fullName} onChange={set("fullName")} placeholder="Your full name" /></Field>
                <Field label="Name you'd like us to use"><TextInput value={profile.preferredName} onChange={set("preferredName")} placeholder="Preferred name" /></Field>
              </div>
              <div className="ff-two">
                <Field label="Email" required hint="We'll send your appointment details here."><TextInput type="email" value={profile.email} onChange={set("email")} placeholder="you@email.com" /></Field>
                <Field label="Mobile number" required={contactPhone} hint={contactPhone ? "Required for texts or calls." : "If you'd like texts or calls."}><TextInput type="tel" value={profile.mobile} onChange={set("mobile")} placeholder="Mobile" /></Field>
              </div>
              <Field label="How would you like us to contact you?" required><RadioRow options={["Email", "Text message", "Phone call"]} value={profile.contactMethod} onChange={set("contactMethod")} /></Field>
              <Field label="May we leave a voicemail or text that mentions Bimz Hair?"><RadioRow options={["Yes, that is fine", "Please keep messages general"]} value={profile.voicemailOk === "Yes" ? "Yes, that is fine" : profile.voicemailOk === "General" ? "Please keep messages general" : undefined} onChange={(v) => patch({ voicemailOk: v.startsWith("Yes") ? "Yes" : "General" })} /></Field>
              <Field label="City and state"><TextInput value={profile.cityState} onChange={set("cityState")} placeholder="City, State" /></Field>
              <Field label="Who is completing this form?" required><RadioRow options={["I am the person being fitted", "I am helping someone else"]} value={profile.completedBy === "self" ? "I am the person being fitted" : profile.completedBy === "helper" ? "I am helping someone else" : undefined} onChange={(v) => patch({ completedBy: v.startsWith("I am the person") ? "self" : "helper" })} /></Field>
              {profile.completedBy === "helper" ? (
                <>
                  <div className="ff-two">
                    <Field label="Your name" required><TextInput value={profile.helperName} onChange={set("helperName")} /></Field>
                    <Field label="Your relationship" required><RadioRow options={["Family member", "Caregiver", "Friend", "Other"]} value={profile.helperRelationship} onChange={set("helperRelationship")} /></Field>
                  </div>
                  <Field label="Your email or phone number" required hint="Please make sure the person being fitted is comfortable with you sharing this."><TextInput value={profile.helperContact} onChange={set("helperContact")} /></Field>
                </>
              ) : null}
              <Field label="Is the person being fitted under 18?" required hint="If yes, a parent or legal guardian will sign the consultation consent."><RadioRow options={["No", "Yes"]} value={profile.isMinor} onChange={set("isMinor")} /></Field>
              <Field label="How did you hear about us?"><RadioRow options={["Instagram", "TikTok", "YouTube", "Google search", "Friend or family", "Clinician or care team", "Returning client", "Other"]} value={profile.hearAbout} onChange={set("hearAbout")} /></Field>
              <Field label="Anything that would make your visit more comfortable?"><CheckRow options={["Using our private space", "Bringing a support person", "Accessibility needs", "A little extra time", "Nothing specific"]} value={profile.comfort} onChange={set("comfort")} /></Field>
            </div>
          ) : null}

          {current === "goal" ? (
            <div className="itx-fields">
              <Field label="Which best describes what you're looking for?" required hint="This tailors the rest of the form to you."><RadioRow options={["Medical or hair-loss support", "Fashion or everyday style", "Both", "Not sure yet"]} value={profile.lookingFor} onChange={set("lookingFor")} /></Field>
              <Field label="What would you love your new hair to do for you?"><TextArea value={profile.hopes} onChange={set("hopes")} placeholder="Optional" /></Field>
              {profile.lookingFor === "Fashion or everyday style" ? (
                <div className="itx-inline-note"><HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.7} /> Perfect — we&apos;ll keep this short. The next steps are about style, budget and a couple of quick confirmations.</div>
              ) : null}
            </div>
          ) : null}

          {current === "hair" ? (
            <div className="itx-fields">
              <p className="itx-sensitive">Share only what you&apos;re comfortable with — we don&apos;t need a diagnosis and won&apos;t ask for records. Choose &quot;Prefer to discuss&quot; for anything.</p>
              <Field label="Which best describes your hair right now?"><RadioRow options={["Full hair", "Some thinning", "Partial hair loss", "Little or no hair right now", "Unsure", "Prefer to discuss during consultation"]} value={profile.hairToday} onChange={set("hairToday")} /></Field>
              <Field label="If you know, what's behind the change?" hint="You do not need to name a diagnosis."><RadioRow options={["Related to a medical treatment", "Related to a health condition", "Gradual thinning", "Another reason", "Unsure", "Prefer to discuss during consultation"]} value={profile.hairCause} onChange={set("hairCause")} /></Field>
              <Field label="Is any treatment timing relevant?" hint="Many clients like to be fitted before hair changes begin."><RadioRow options={["Treatment starting soon", "Currently in treatment", "Treatment finished", "Not applicable", "Unsure", "Prefer to discuss during consultation"]} value={profile.treatmentTiming} onChange={set("treatmentTiming")} /></Field>
              {["Treatment starting soon", "Currently in treatment", "Treatment finished"].includes(profile.treatmentTiming ?? "") ? (
                <Field label="Approximate date that matters (month and year)"><TextInput type="month" value={profile.treatmentDate} onChange={set("treatmentDate")} /></Field>
              ) : null}
              <Field label="Anything else about your hair?" hint="Please do not type or upload medical records here."><TextArea value={profile.hairElse} onChange={set("hairElse")} /></Field>
            </div>
          ) : null}

          {current === "scalp" ? (
            <div className="itx-fields">
              <Field label="How does your scalp usually feel?"><CheckRow options={["Comfortable", "Tender or sensitive", "Easily itchy or irritated", "Unsure", "Prefer to discuss during consultation"]} value={profile.scalpFeel} onChange={set("scalpFeel")} /></Field>
              <Field label="Have you reacted to any of these?" hint="This helps us avoid materials that may bother you."><CheckRow options={["Wig adhesive or glue", "Wig tape", "Latex", "Silicone", "Lace or certain fabrics", "Hair or scalp products", "None that I know of", "Unsure"]} value={profile.sensitivities} onChange={toggleSensitivity} /></Field>
              {profile.sensitivities?.some((s) => !["None that I know of", "Unsure"].includes(s)) ? (
                <Field label="Tell us a little about the reaction"><TextArea value={profile.sensitivityNote} onChange={set("sensitivityNote")} rows={2} /></Field>
              ) : null}
              <Field label="Would you prefer to avoid adhesives?"><RadioRow options={["Yes", "No", "Not sure"]} value={profile.avoidAdhesive} onChange={set("avoidAdhesive")} /></Field>
              <Field label="Any area of your scalp to avoid or be gentle with?"><RadioRow options={["Yes", "No", "Prefer to discuss during consultation"]} value={profile.avoidArea} onChange={set("avoidArea")} /></Field>
              {profile.avoidArea === "Yes" ? <Field label="Please describe the area"><TextInput value={profile.avoidAreaDesc} onChange={set("avoidAreaDesc")} /></Field> : null}
            </div>
          ) : null}

          {current === "style" ? (
            <div className="itx-fields">
              <Field label="Have you worn a wig or topper before?"><RadioRow options={["Never", "A few times", "Regularly"]} value={profile.wigExperience} onChange={set("wigExperience")} /></Field>
              {profile.wigExperience && profile.wigExperience !== "Never" ? (
                <>
                  <Field label="What did you like, or not like, about it?"><TextArea value={profile.wigLiked} onChange={set("wigLiked")} rows={2} /></Field>
                  <Field label="Which types have you worn?"><CheckRow options={["Lace front", "Full lace", "Glueless", "Silicone grip or band", "Monofilament", "Topper", "Not sure"]} value={profile.wigTypes} onChange={set("wigTypes")} /></Field>
                </>
              ) : null}
              <Field label="Head measurement, if you know it (inches around)" hint="Cap sizes: XS 20.5&quot;, S 21.5&quot;, M 22.5&quot;, L 23.5&quot;.">
                <TextInput value={profile.measureAtVisit ? "" : profile.headMeasurement} onChange={set("headMeasurement")} placeholder={profile.measureAtVisit ? "We'll measure at your visit" : 'e.g. 22"'} />
              </Field>
              <Consent checked={profile.measureAtVisit} onChange={(v) => patch({ measureAtVisit: v, headMeasurement: v ? "" : profile.headMeasurement })}>I&apos;m not sure — please measure me at my consultation.</Consent>
              {profile.styleTexture || profile.styleLength ? (
                <div className="itx-carried-row">
                  <Carried label="Length (from your build)" value={profile.styleLength} />
                  <Carried label="Texture (from your build)" value={profile.styleTexture} />
                </div>
              ) : null}
              <Field label="Overall look"><RadioRow options={["Close to my own hair", "Something new", "Not sure yet"]} value={profile.styleLook} onChange={set("styleLook")} /></Field>
              <Field label="Length"><RadioRow options={["Short", "Chin to shoulder", "Past the shoulder", "Long", "Not sure"]} value={profile.styleLength} onChange={set("styleLength")} /></Field>
              <Field label="Texture"><RadioRow options={["Straight", "Wavy", "Curly", "Coily or kinky", "Not sure"]} value={profile.styleTexture} onChange={set("styleTexture")} /></Field>
              <Field label="Colour"><CheckRow options={["Natural black", "Dark brown", "Brown", "Blonde", "Red or auburn", "Grey or salt and pepper", "With highlights", "Not sure"]} value={profile.styleColour} onChange={set("styleColour")} /></Field>
              <Field label="What matters most? (up to three)"><CheckRow max={3} options={["Natural look", "All-day comfort", "Feels secure", "Easy care", "Lightweight", "Breathable", "Styling versatility"]} value={profile.stylePriorities} onChange={set("stylePriorities")} /></Field>
            </div>
          ) : null}

          {current === "pay" ? (
            <div className="itx-fields">
              <Field label="Approximate budget (USD)"><TextInput type="number" value={profile.budgetDiscuss ? "" : profile.budget} onChange={set("budget")} placeholder={profile.budgetDiscuss ? "We'll discuss" : "Optional"} /></Field>
              <Consent checked={profile.budgetDiscuss} onChange={(v) => patch({ budgetDiscuss: v, budget: v ? "" : profile.budget })}>Not sure yet, or I&apos;d prefer to discuss.</Consent>
              <Field label="When would you like to be wearing your new hair?"><RadioRow options={["As soon as possible", "Within a month", "In 1–3 months", "By a specific date", "Flexible", "Not sure"]} value={profile.wearBy} onChange={set("wearBy")} /></Field>
              {profile.wearBy === "By a specific date" ? <Field label="Date"><TextInput type="date" value={profile.wearByDate} onChange={set("wearByDate")} /></Field> : null}
              {medical ? (
                <>
                  <Field label="How are you thinking of paying?" hint="You don't need any documents to book or attend a consultation."><CheckRow options={["Paying myself", "My health insurance", "Medicaid", "Using HSA or FSA funds", "Not sure", "Prefer to discuss during consultation"]} value={profile.payment} onChange={set("payment")} /></Field>
                  {insurance ? (
                    <>
                      <div className="itx-inline-note"><HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.7} /> Choosing insurance here doesn&apos;t collect any plan details — those come after your consultation (the <Link href="/insurance-billing">billing form</Link>), only if you go ahead. See the <Link href="/policies/insurance-guide">Insurance &amp; Payment Guide</Link>.</div>
                      <Field label="Do you have a prescription or letter for a wig / cranial prosthesis?"><RadioRow options={["Yes", "Not yet", "Not sure"]} value={profile.hearPrescription} onChange={set("hearPrescription")} /></Field>
                    </>
                  ) : null}
                </>
              ) : null}
              <Field label="Anything else you'd like us to know before we meet?"><TextArea value={profile.anythingElse} onChange={set("anythingElse")} /></Field>
            </div>
          ) : null}

          {current === "cover" ? (
            <div className="itx-fields">
              <p className="itx-sensitive">All optional — you don&apos;t need any of this to book or attend a consultation. Share it only if it helps us prepare for insurance or a prescribed cranial prosthesis. We never ask for medical records.</p>
              <div className="ff-two">
                <Field label="Insurance company"><TextInput value={profile.planName} onChange={set("planName")} placeholder="Optional" /></Field>
                <Field label="Member ID"><TextInput value={profile.memberId} onChange={set("memberId")} placeholder="Optional" /></Field>
              </div>
              <div className="ff-two">
                <Field label="Group number"><TextInput value={profile.groupNo} onChange={set("groupNo")} placeholder="Optional" /></Field>
                <Field label="Is the subscriber someone other than you?"><RadioRow options={["No", "Yes"]} value={profile.subscriberOther} onChange={set("subscriberOther")} /></Field>
              </div>
              {profile.subscriberOther === "Yes" ? (
                <>
                  <div className="ff-two">
                    <Field label="Subscriber name"><TextInput value={profile.subscriberName} onChange={set("subscriberName")} /></Field>
                    <Field label="Relationship to you"><TextInput value={profile.subscriberRelationship} onChange={set("subscriberRelationship")} /></Field>
                  </div>
                  <Field label="Subscriber date of birth"><TextInput type="date" value={profile.subscriberDob} onChange={set("subscriberDob")} /></Field>
                </>
              ) : null}
              <Field label="Do you have secondary insurance?"><RadioRow options={["No", "Yes"]} value={profile.secondaryInsurance} onChange={set("secondaryInsurance")} /></Field>
              <Field label="Do you have a diagnosis related to hair loss?" hint="You don't need to name it — this just helps us prepare."><RadioRow options={["No", "Yes"]} value={profile.diagnosisHairLoss} onChange={set("diagnosisHairLoss")} /></Field>
              {profile.diagnosisHairLoss === "Yes" ? (
                <Field label="If you'd like to share it"><TextInput value={profile.diagnosisText} onChange={set("diagnosisText")} placeholder="Optional" /></Field>
              ) : null}
              <Field label="Do you have a prescription for a cranial prosthesis?"><RadioRow options={["No", "Yes"]} value={profile.prescriptionProsthesis} onChange={set("prescriptionProsthesis")} /></Field>
              {profile.prescriptionProsthesis === "Yes" ? (
                <>
                  <div className="ff-two">
                    <Field label="Prescribing physician name"><TextInput value={profile.physicianName} onChange={set("physicianName")} /></Field>
                    <Field label="Physician phone"><TextInput type="tel" value={profile.physicianPhone} onChange={set("physicianPhone")} /></Field>
                  </div>
                  <Field label="Physician NPI (if known)"><TextInput value={profile.physicianNpi} onChange={set("physicianNpi")} placeholder="Optional" /></Field>
                </>
              ) : null}
            </div>
          ) : null}

          {current === "send" ? (
            <div className="itx-fields">
              {/* The notice is given here, in full summary, before the acknowledgment — not just linked. */}
              <section className="itx-notice" aria-labelledby="itx-notice-title">
                <h3 id="itx-notice-title">Notice of Privacy Practices</h3>
                <p>How your information is used and shared, and your rights. In short:</p>
                <ul>
                  <li><b>What we keep:</b> your contact and appointment details, style preferences, fitting measurements, and any health details you choose to share (always optional).</li>
                  <li><b>How we use it:</b> to fit and prepare your piece, to bill your plan or Medicaid if you ask us to, and to run our studio, including your five-day check-in.</li>
                  <li><b>We need your written permission</b> to use your photos or story publicly, for marketing, or to share it for any other purpose. We never sell your information.</li>
                  <li><b>Your rights:</b> see or copy your records, ask for corrections, limit what we share, choose how we contact you, and get a paper copy of this notice.</li>
                  <li><b>How long:</b> we keep your client record for seven years after your last visit or order.</li>
                </ul>
                <a className="itx-notice-link" href="/policies/privacy" target="_blank" rel="noopener noreferrer">
                  Read the full notice (opens in a new tab)
                </a>
              </section>
              <Consent
                checked={profile.ackPrivacy}
                onChange={(v) => patch({ ackPrivacy: v, ackPrivacyAt: v ? new Date().toISOString() : undefined })}
              >
                I&apos;ve been given the Bimz Hair Notice of Privacy Practices shown above, and I know I can read the full notice or ask for a paper copy at any time. <em className="ff-req">required</em>
              </Consent>
              {hasHealthAnswers(profile) ? (
                <Consent checked={profile.ackHealthUse} onChange={set("ackHealthUse")}>I agree Bimz Hair may use the hair, scalp and treatment-timing answers I&apos;ve chosen to share to prepare for and carry out my consultation and fitting. <em className="ff-req">required</em></Consent>
              ) : null}
              <Consent checked={profile.ackAccuracy} onChange={set("ackAccuracy")}>The information I&apos;ve shared is accurate to the best of my knowledge. I can update it any time before my appointment. <em className="ff-req">required</em></Consent>
              <Consent checked={profile.joinInsider} onChange={set("joinInsider")}>Yes, I&apos;d like to join Bimz Insider for news and offers. (Optional — your form answers are never used for marketing.)</Consent>
              <p className="itx-next">What happens next: Bimpe reviews your answers before your appointment. If anything is unclear, we may reach out using the contact method you chose. To order a medical piece, you&apos;ll also <Link href="/consent">sign your consultation consent</Link>.</p>
            </div>
          ) : null}

          {sendErr ? <p className="itx-send-err" role="alert">{sendErr}</p> : null}
          <div className="itx-nav">
            {step > 0 ? (
              <button type="button" className="bkx-back" onClick={back}><HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Back</button>
            ) : (
              <Link className="bkx-back" href="/booking"><HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Booking</Link>
            )}
            {step < steps.length - 1 ? (
              <button type="button" className="bkx-next" disabled={current === "about" && !aboutValid} onClick={next}>Continue <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} /></button>
            ) : (
              <button type="button" className="bkx-next" disabled={!canSubmit || sending} onClick={submitIntake}>
                {sending ? "Sending…" : "Submit my intake"} <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      </div>
    </V5Frame>
  );
}
