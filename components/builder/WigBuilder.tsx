"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, Tick02Icon, SparklesIcon, PencilEdit02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import {
  baseOptions,
  capSizeOptions,
  colours,
  defaultSelections,
  densityOptions,
  guideLine,
  highlightOptions,
  makeShareCode,
  readBuild,
  reviewRows,
  selectionRows,
  skinTones,
  STEP_COUNT,
  storeBuild,
  storeBuildCode,
  stepTitles,
  summaryLine,
  textures,
  type Selections,
} from "@/lib/wigBuilder";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import AuthGate from "@/components/AuthGate";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";

/* Custom wig builder — v5 canvas design. QUOTE REQUEST ONLY:
   no price, estimate range or upgrade charge is ever shown, and nothing here
   touches the cart, checkout or invoicing. The customer designs, reviews their
   choices, then taps "Request an estimate" — the design + contact details go to
   Bimz (POST /api/builds/request) and the customer sees a confirmation. Bimz
   quotes; a Shopify draft-order invoice is sent by staff only after the customer
   agrees. Save (My Bimz), resume (?code=) and the local draft are unchanged. */

/** Style reference shown in place of the old illustrated mannequin: a real Bimz
 *  wig on a salon stand. Single constant so an approved swap is one line. */
const STYLE_REFERENCE = {
  src: "/images/med_BrownStraight_7612_Front.jpg",
  alt: "A Bimz Hair dark brown straight lace wig on a salon stand",
};

const CONTACT_PREFS = ["Email", "Phone call", "Text message", "WhatsApp"] as const;

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="v5-chip v5-bchip">
      {children}
    </button>
  );
}

/** Display order of the nine steps → their index in `touched` (the journey
 *  question is stored as index 8 but shown first). */
const STEPS: { idx: number; short: string }[] = [
  { idx: 8, short: "Journey" },
  { idx: 0, short: "Skin tone" },
  { idx: 1, short: "Texture" },
  { idx: 2, short: "Length" },
  { idx: 3, short: "Colour" },
  { idx: 4, short: "Highlights" },
  { idx: 5, short: "Base & cap" },
  { idx: 6, short: "Density" },
  { idx: 7, short: "Cap size" },
];

function Step({ n, title, hint, done, children }: { n: number; title: string; hint?: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={`v5-bstep${done ? " is-done" : ""}`} id={`step-${n}`} aria-labelledby={`step-${n}-title`}>
      <div className="v5-bstep-head">
        <span className="v5-bstep-n v5tnum">Nº {String(n).padStart(2, "0")}</span>
        <div>
          <h2 id={`step-${n}-title`}>{title}</h2>
          {hint ? <p>{hint}</p> : null}
        </div>
        <span className="v5-bstep-done" aria-label={done ? "Chosen" : "Not chosen yet"}>
          {done ? <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.4} /> : null}
        </span>
      </div>
      <div className="v5-bstep-body">{children}</div>
    </section>
  );
}

const COMFORT = [
  ["siliconeStrips", "Silicone strips", "Extra hold without adhesive"],
  ["gluelessBand", "Glueless band", "Adjustable — wear it straight away"],
  ["medicalCap", "Medical-grade cap", "Comfort lining for sensitive scalps"],
] as const;

export default function WigBuilder() {
  const { user } = useAuth();
  const [supabase] = useState(() => createClient());
  const [s, setS] = useState<Selections>(defaultSelections);
  const [gate, setGate] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  // quote request form
  const [form, setForm] = useState({ name: "", email: "", phone: "", contactPref: "Email", notes: "", consent: false, company: "" });
  const [reqState, setReqState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [reqError, setReqError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  // Resume a saved build. A ?code=/?build= in the URL loads it from the account
  // (cross-device); otherwise fall back to the local draft.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code") || new URLSearchParams(window.location.search).get("build");
    if (code) {
      (async () => {
        try {
          const res = await fetch(`/api/builds/resume?code=${encodeURIComponent(code)}`);
          const d = await res.json();
          if (res.ok && d.selections) {
            setS({ ...defaultSelections, ...d.selections });
            storeBuildCode(code);
            setHydrated(true);
            return;
          }
        } catch { /* fall through to local */ }
        const prev = readBuild();
        if (prev) setS(prev);
        setHydrated(true);
      })();
      return;
    }
    const prev = readBuild();
    if (prev) setS(prev);
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) storeBuild(s);
  }, [s, hydrated]);

  const update = (patch: Partial<Selections>, step: number) =>
    setS((prev) => ({ ...prev, ...patch, touched: [...prev.touched.filter((t) => t !== step), step] }));

  const rows = selectionRows(s);
  const review = reviewRows(s);
  const progress = (s.touched.length / STEP_COUNT) * 100;
  const done = (idx: number) => s.touched.includes(idx);
  const nextStep = STEPS.findIndex((st) => !done(st.idx));

  const goToReview = () => document.getElementById("review")?.scrollIntoView({ behavior: "smooth", block: "start" });

  // Prefill contact details for signed-in customers (they can still edit them).
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      email: f.email || user.email || "",
      name: f.name || user.name || "",
    }));
  }, [user]);

  const requestEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqState === "sending") return;
    setReqState("sending");
    setReqError(null);
    setFieldErrors({});
    try {
      const res = await fetch("/api/builds/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, selections: s }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFieldErrors(d.fieldErrors ?? {});
        setReqError(d.error || "Something went wrong. Please try again.");
        setReqState("error");
        return;
      }
      storeBuild(s);
      setReference(d.reference ?? null);
      setReqState("done");
      window.setTimeout(() => doneRef.current?.focus(), 60);
    } catch {
      setReqError("We couldn't reach Bimz just now. Please check your connection and try again.");
      setReqState("error");
    }
  };

  const saveBuild = async () => {
    if (!user) {
      setGate(true);
      return;
    }
    setSaveError(null);
    const code = makeShareCode();
    // Persist the build to the account (RLS-scoped).
    const { error } = await supabase.from("custom_builds").insert({
      user_id: user.id,
      share_code: code,
      selections: s,
      estimate: { summary: summaryLine(s) }, // summary only — the builder never prices a piece
    });
    if (error) {
      setSaveError(error.message);
      return;
    }
    storeBuildCode(code);
    setSavedCode(code);
  };

  const jump = (n: number) => document.getElementById(`step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <section className="view v5page v5-builder">
        {/* ---------- masthead + title band ---------- */}
        <section className="v5hero v5hero-solid">
          <Masthead />
          <div className="v5wrap v5-shophero">
            <div className="v5-shophero-copy">
              <span className="v5eyebrow">The Atelier · Bimz live builder</span>
              <h1 className="v5h1 v5-shophero-title">Build your wig, one choice at a time.</h1>
              <p className="v5lede">
                We start from our house base — natural 1B, silky straight, 14&quot; — and you add to it.
                Review your choices, then request an estimate — no payment and no checkout; nothing
                is confirmed until we speak.
              </p>
            </div>
            <div className="v5-shophero-count">
              <span className="v5tnum">{s.touched.length}/{STEP_COUNT}</span>
              <span>choices made</span>
            </div>
          </div>
        </section>

        {/* ---------- sticky step rail ---------- */}
        <nav className="v5-shopbar v5-brail" aria-label="Builder steps">
          <div className="v5wrap v5-brail-row">
            {STEPS.map((st, i) => (
              <button
                key={st.idx}
                type="button"
                className={`v5-brail-step${done(st.idx) ? " is-done" : ""}${i === nextStep ? " is-next" : ""}`}
                onClick={() => jump(i + 1)}
              >
                <span className="v5tnum">{done(st.idx) ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} /> : String(i + 1).padStart(2, "0")}</span>
                {st.short}
              </button>
            ))}
            <button type="button" className={`v5-brail-step v5-brail-review${reqState === "done" ? " is-done" : ""}`} onClick={goToReview}>
              <span className="v5tnum">{reqState === "done" ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} /> : "10"}</span>
              Review &amp; request
            </button>
          </div>
          <div className="v5-brail-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
        </nav>

        {/* ---------- builder ---------- */}
        <div className="v5wrap v5-blayout">
          <div className="v5-bsteps">
            <Step n={1} title="Fashion or medical?" hint="This tailors the fit, cap and comfort options — and how we care for you." done={done(8)}>
              <div className="v5-bjourney">
                {([
                  ["fashion", "Fashion & everyday", "Colour, cut and texture for the joy of it."],
                  ["medical", "Medical & hair-loss", "Comfort-first caps, discretion and insurance help."],
                ] as const).map(([key, label, note]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={s.journeyType === key}
                    className="v5-bjourney-opt"
                    onClick={() => update({ journeyType: key }, 8)}
                  >
                    <b>{label}</b>
                    <span>{note}</span>
                  </button>
                ))}
              </div>
            </Step>

            <Step n={2} title={stepTitles[0]} hint="We preview every piece on this tone, so what you see is closer to you." done={done(0)}>
              <div className="v5-bchips">
                {skinTones.map((t) => (
                  <Chip key={t.name} active={s.touched.includes(0) && s.skinTone === t.name} onClick={() => update({ skinTone: t.name }, 0)}>
                    <span className="v5-bsw" style={{ background: t.swatch }} />
                    {t.name}
                  </Chip>
                ))}
              </div>
            </Step>

            <Step n={3} title={stepTitles[1]} hint="Selecting a texture reshapes the piece on the stand." done={done(1)}>
              <div className="v5-bchips">
                {textures.map((t) => (
                  <Chip key={t} active={s.texture === t} onClick={() => update({ texture: t }, 1)}>{t}</Chip>
                ))}
              </div>
            </Step>

            <Step n={4} title={stepTitles[2]} hint="Measured from the crown, straightened." done={done(2)}>
              <div className="v5-blength">
                <span className="v5-blength-val v5tnum">{s.lengthInches}&quot;</span>
                <span className="v5-blength-cap">8 bob · 14 mid · 22 long · 30 extra long</span>
              </div>
              <input
                className="v5-bslider"
                type="range"
                min={8}
                max={30}
                step={2}
                value={s.lengthInches}
                aria-label="Length in inches"
                style={{ ["--fill" as string]: `${((s.lengthInches - 8) / 22) * 100}%` }}
                onChange={(e) => update({ lengthInches: Number(e.target.value) }, 2)}
              />
              <div className="v5-bslider-marks v5tnum"><span>8&quot;</span><span>14&quot;</span><span>22&quot;</span><span>30&quot;</span></div>
            </Step>

            <Step n={5} title={stepTitles[3]} hint="Shades are a guide; your consultant confirms the final colour." done={done(3)}>
              <div className="v5-bchips">
                {colours.map((c) => (
                  <Chip key={c.name} active={s.colour === c.name} onClick={() => update({ colour: c.name }, 3)}>
                    <span className="v5-bsw" style={{ background: c.swatch }} />
                    {c.name}
                  </Chip>
                ))}
              </div>
            </Step>

            <Step n={6} title={stepTitles[4]} hint="Optional. Lights add depth and dimension." done={done(4)}>
              <div className="v5-bchips">
                {highlightOptions.map((h) => (
                  <Chip key={h} active={s.highlights === h} onClick={() => update({ highlights: h }, 4)}>{h}</Chip>
                ))}
              </div>
            </Step>

            <Step n={7} title={stepTitles[5]} hint="This changes how the hairline sits and how it feels to wear." done={done(5)}>
              <div className="v5-bchips">
                {baseOptions.map((b) => (
                  <Chip key={b} active={s.base === b} onClick={() => update({ base: b }, 5)}>{b}</Chip>
                ))}
              </div>
              <div className="v5-bswitches">
                {COMFORT.map(([key, label, note]) => {
                  const on = s[key];
                  return (
                    <button key={key} type="button" className={`v5-bswitch${on ? " on" : ""}`} onClick={() => update({ [key]: !on } as Partial<Selections>, 5)} aria-pressed={on}>
                      <span className="v5-bswitch-tx"><b>{label}</b><span>{note}</span></span>
                      <span className="v5-bswitch-track" aria-hidden="true">
                        <span className="v5-bswitch-knob">{on ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.4} /> : null}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Step>

            <Step n={8} title={stepTitles[6]} hint="Fullness, not length." done={done(6)}>
              <div className="v5-bchips">
                {densityOptions.map((d) => (
                  <Chip key={d} active={s.density === d} onClick={() => update({ density: d }, 6)}>{d}</Chip>
                ))}
              </div>
            </Step>

            <Step n={9} title={stepTitles[7]} hint="Not sure? Choose custom and we'll measure at your fitting." done={done(7)}>
              <div className="v5-bchips">
                {capSizeOptions.map((c) => (
                  <Chip key={c} active={s.capSize === c} onClick={() => update({ capSize: c }, 7)}>{c}</Chip>
                ))}
              </div>
            </Step>

            {/* ---------- Nº 10 review & request an estimate ---------- */}
            <section className="v5-bstep v5-breview" id="review" aria-labelledby="review-title">
              <div className="v5-bstep-head">
                <span className="v5-bstep-n v5tnum">Nº 10</span>
                <div>
                  <h2 id="review-title">Review &amp; request an estimate</h2>
                  <p>Check your design, add your details, and we&apos;ll send you a quote. Nothing is charged and nothing is confirmed until we speak.</p>
                </div>
                <span className="v5-bstep-done" aria-hidden="true">{reqState === "done" ? <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.4} /> : null}</span>
              </div>

              <div className="v5-bstep-body">
                <dl className="v5-breview-list">
                  {review.map((r) => (
                    <div key={r.label}>
                      <dt>{r.label}</dt>
                      <dd className={r.chosen ? "" : "todo"}>{r.value}</dd>
                      {reqState !== "done" ? (
                        <button type="button" className="v5-breview-edit" onClick={() => jump(r.step)} aria-label={`Edit ${r.label}`}>
                          <HugeiconsIcon icon={PencilEdit02Icon} size={15} strokeWidth={1.7} />
                          Edit
                        </button>
                      ) : <span />}
                    </div>
                  ))}
                </dl>

                {reqState === "done" ? (
                  <div className="v5-bdone" role="status">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} size={30} strokeWidth={1.5} />
                    <h3 ref={doneRef} tabIndex={-1}>Thank you — your request is with Bimz.</h3>
                    <p>
                      We&apos;ve received your design{reference ? <> (reference <b className="v5tnum">{reference}</b>)</> : null} and
                      we&apos;ll get back to you with a quote{form.contactPref !== "Email" ? ` by ${form.contactPref.toLowerCase()}` : ""},
                      usually within 1–2 business days. A copy is on its way to <b>{form.email}</b>.
                    </p>
                    <p className="v5-bdone-note">Nothing has been charged. If you&apos;re happy with the quote, we&apos;ll send a secure invoice to confirm your order.</p>
                    <div className="v5-actions">
                      <Link className="v5btn v5btn-ink" href="/fashion">Browse ready-to-wear <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
                      <Link className="v5ul v5-textlink" href="/consult">Prefer to talk it through? Book a consultation</Link>
                    </div>
                  </div>
                ) : (
                  <form className="v5-bform" onSubmit={requestEstimate} noValidate>
                    <div className="v5-bform-grid">
                      <label className={fieldErrors.name ? "has-err" : undefined}>
                        <span>Full name</span>
                        <input type="text" autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={!!fieldErrors.name} />
                        {fieldErrors.name ? <em>{fieldErrors.name}</em> : null}
                      </label>
                      <label className={fieldErrors.email ? "has-err" : undefined}>
                        <span>Email</span>
                        <input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={!!fieldErrors.email} />
                        {fieldErrors.email ? <em>{fieldErrors.email}</em> : null}
                      </label>
                      <label className={fieldErrors.phone ? "has-err" : undefined}>
                        <span>Phone {form.contactPref === "Email" ? <small>(optional)</small> : null}</span>
                        <input type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} aria-invalid={!!fieldErrors.phone} />
                        {fieldErrors.phone ? <em>{fieldErrors.phone}</em> : null}
                      </label>
                      <label>
                        <span>Best way to reach you</span>
                        <span className="v5-select v5-bform-select">
                          <select value={form.contactPref} onChange={(e) => setForm({ ...form, contactPref: e.target.value })}>
                            {CONTACT_PREFS.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </span>
                      </label>
                      <label className="v5-bform-wide">
                        <span>Anything else we should know? <small>(optional)</small></span>
                        <textarea rows={4} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="An occasion or deadline, a photo you love, comfort needs…" />
                      </label>
                      {/* honeypot — hidden from people, catches bots */}
                      <label className="v5-sr" aria-hidden="true">
                        Company <input type="text" tabIndex={-1} autoComplete="off" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                      </label>
                    </div>
                    <label className={`v5-bform-consent${fieldErrors.consent ? " has-err" : ""}`}>
                      <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
                      <span>Bimz Hair may contact me about this request. {fieldErrors.consent ? <em>{fieldErrors.consent}</em> : null}</span>
                    </label>
                    {reqError ? <p className="v5-bform-err" role="alert">{reqError}</p> : null}
                    <div className="v5-actions">
                      <button type="submit" className="v5btn v5btn-ink" disabled={reqState === "sending"}>
                        {reqState === "sending" ? "Sending…" : "Request an estimate"}
                        {reqState !== "sending" ? <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /> : null}
                      </button>
                      <span className="v5-bform-fine">No payment, no checkout. We reply with a quote.</span>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>

          {/* ---------- sticky style reference + summary ---------- */}
          <aside className="v5-bside">
            <figure className="v5-bpreview">
              <div className="v5-bref">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={STYLE_REFERENCE.src} alt={STYLE_REFERENCE.alt} />
                <span className="v5-bref-label">Style reference</span>
              </div>
              <figcaption className="v5-bpreview-tag">
                <span className="v5-eyebrow v5-accent">Your design</span>
                <span>{s.touched.length === 0 ? `House base — ${"natural 1B, silky straight, 14\""}` : summaryLine(s)}</span>
                <small>Reference photo of a Bimz piece on a salon stand. Your wig is made to the choices you make here.</small>
              </figcaption>
            </figure>

            <div className="v5-bprice">
              <span className="v5-eyebrow v5-accent">{reqState === "done" ? "Request sent" : "Ready when you are"}</span>
              <p className="v5-bprice-lead">
                {reqState === "done"
                  ? "Bimz has your design. We'll come back to you with a quote."
                  : "Review your choices and request an estimate. No payment, no checkout."}
              </p>
              {savedCode ? (
                <div className="v5-bsaved" role="status">
                  <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.2} />
                  Saved to My Bimz — code <b>{savedCode}</b>
                </div>
              ) : null}
              {saveError ? <div className="v5-bsaveerr" role="alert">Couldn&apos;t save — {saveError}. Please try again.</div> : null}
              <div className="v5-bcta">
                <button type="button" className="v5btn v5btn-accent" onClick={goToReview}>
                  {reqState === "done" ? "View confirmation" : "Review & request an estimate"} <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.6} />
                </button>
                <button type="button" className="v5btn v5btn-ghost" onClick={saveBuild}>
                  {savedCode ? "Saved" : "Save my build"}
                </button>
              </div>
            </div>

            <div className="v5-bguide">
              <HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.6} />
              <p>{guideLine(s)}</p>
            </div>

            <div className="v5-bsummary">
              <div className="v5-bsummary-top">
                <span className="v5-eyebrow v5-muted">Your piece so far</span>
                <span className="v5tnum">{s.touched.length} of {STEP_COUNT}</span>
              </div>
              <dl className="v5-brows">
                {rows.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd className={r.chosen ? "" : "todo"}>{r.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>

        <Footer />
      </section>

      {/* mobile sticky bar */}
      <div className="v5-bmobilebar">
        <div>
          <b className="v5tnum">{s.touched.length}/{STEP_COUNT} chosen</b>
          <span>{reqState === "done" ? "Request sent" : "No payment · quote request"}</span>
        </div>
        <button type="button" onClick={goToReview}>{reqState === "done" ? "View" : "Request an estimate"}</button>
      </div>

      <AuthGate
        open={gate}
        onClose={() => setGate(false)}
        title="Create an account to save your build"
        body="Sign in or create a free account to keep this custom piece in My Bimz — and pick up right where you left off."
      />
    </>
  );
}
