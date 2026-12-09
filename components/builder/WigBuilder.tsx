"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  Tick02Icon,
  PencilEdit02Icon,
  CheckmarkCircle02Icon,
  Image01Icon,
  Cancel01Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import {
  BASE_COLORS,
  CAP_CONSTRUCTIONS,
  CAP_SIZES,
  COLOR_DETAILS,
  DENSITIES,
  LENGTHS,
  STEPS,
  STYLES,
  TEXTURES,
  defaultSelections,
  guideLine,
  makeShareCode,
  previewKey,
  readBuild,
  reviewRows,
  sanitizeSelections,
  snapToPreview,
  selectionRows,
  storeBuild,
  storeBuildCode,
  summaryLine,
  type Selections,
} from "@/lib/wigBuilder";
import { lookupPreview } from "@/lib/wigPreviews";
import { availableFor } from "@/lib/wigCombos";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import AuthGate from "@/components/AuthGate";
import ShopHero from "@/components/shop/ShopHero";
import { Footer } from "@/components/v5/HomeClose";

/* Custom wig builder (v2) — six steps, quote request only.
   1 Category · 2 Fit & cap comfort · 3 Texture, style & length ·
   4 Colour & highlights · 5 Density, inspiration photo & notes ·
   6 Review, optional wig name & request an estimate.
   Previews come from the approved manifest by EXACT key (lib/wigPreviews);
   anything else says "Preview unavailable for this combination" — never a
   silent substitute. No price, cart, checkout or invoice anywhere here. */

const CONTACT_PREFS = ["Email", "Phone call", "Text message", "WhatsApp"] as const;
const COMFORT = [
  ["siliconeStrips", "Silicone strips", "Extra hold without adhesive"],
  ["gluelessBand", "Glueless band", "Adjustable — wear it straight away"],
  ["medicalCap", "Medical-grade cap", "Comfort lining for sensitive scalps"],
] as const;
const TEXTURE_HINT: Record<string, string> = {
  Silky: "Smooth and glossy",
  Yaki: "Soft, relaxed-hair feel",
  Kinky: "Natural, textured feel",
};

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="v5-chip v5-bchip">
      {children}
    </button>
  );
}

function Step({ n, title, hint, done, children }: { n: number; title: string; hint?: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={`v5-bstep${done ? " is-done" : ""}`} id={`step-${n}`} aria-labelledby={`step-${n}-title`}>
      <div className="v5-bstep-head">
        <span className="v5-bstep-n v5tnum">{String(n).padStart(2, "0")}</span>
        <div>
          <h2 id={`step-${n}-title`}>{title}</h2>
          {hint ? <p>{hint}</p> : null}
        </div>
        <span className="v5-bstep-done" aria-label={done ? "Done" : "Not done yet"}>
          {done ? <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.4} /> : null}
        </span>
      </div>
      <div className="v5-bstep-body">{children}</div>
    </section>
  );
}

/* One labelled group of options inside a step (label + optional note + choices). */
function Field({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="v5-bfield" role="group" aria-label={label}>
      <div className="v5-bfield-head">
        <span className="v5-bfield-label">{label}</span>
        {note ? <span className="v5-bfield-note">{note}</span> : null}
      </div>
      {children}
    </div>
  );
}

export default function WigBuilder() {
  const { user } = useAuth();
  const [supabase] = useState(() => createClient());
  const [s, setS] = useState<Selections>(defaultSelections);
  const [gate, setGate] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);
  // The design as it was when last saved — lets us offer "Save as another build" once it changes.
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  // inspiration photo (kept in memory only; sent with the request)
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  // quote request form
  const [form, setForm] = useState({ name: "", email: "", phone: "", contactPref: "Email", consent: false, hp: "" });
  const [reqState, setReqState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [reqError, setReqError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  // Resume a saved build (?code=/?build= from the account) or the local draft.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const code = sp.get("code") || sp.get("build");
    (async () => {
      if (code) {
        try {
          const res = await fetch(`/api/builds/resume?code=${encodeURIComponent(code)}`);
          const d = await res.json();
          if (res.ok && d.selections) {
            setS(sanitizeSelections(d.selections));
            storeBuildCode(code);
            setHydrated(true);
            return;
          }
        } catch { /* fall through to local */ }
      }
      const prev = readBuild();
      if (prev) setS(prev);
      setHydrated(true);
    })();
  }, []);
  useEffect(() => {
    if (hydrated) storeBuild(s);
  }, [s, hydrated]);

  // Prefill contact details for signed-in customers.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, email: f.email || user.email || "", name: f.name || user.name || "" }));
  }, [user]);

  // Object URL for the photo thumbnail.
  useEffect(() => {
    if (!photo) return setPhotoUrl(null);
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // Every change is snapped onto a combination that exists in the preview pack.
  const update = (patch: Partial<Selections>, step: number) =>
    setS((prev) => snapToPreview({ ...prev, ...patch, touched: [...prev.touched.filter((t) => t !== step), step] }));
  const avail = {
    texture: availableFor("texture", s),
    style: availableFor("style", s),
    lengthInches: availableFor("lengthInches", s),
    baseColor: availableFor("baseColor", s),
    colorDetail: availableFor("colorDetail", s),
  };

  const done = (n: number) => (n === 6 ? reqState === "done" : s.touched.includes(n));
  const nextStep = STEPS.find((st) => !done(st.n))?.n ?? 6;
  const progress = (STEPS.filter((st) => done(st.n)).length / STEPS.length) * 100;
  const rows = selectionRows(s);
  const review = reviewRows(s);
  const key = previewKey(s);
  const preview = useMemo(() => (key ? lookupPreview(key) : null), [key?.category, key?.lengthInches, key?.texture, key?.style, key?.baseColor, key?.colorDetail]); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = (n: number) => document.getElementById(`step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const onPhoto = (f: File | null) => {
    setPhotoErr(null);
    if (!f) return setPhoto(null);
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type)) return setPhotoErr("Please choose a JPG, PNG, WebP or HEIC image.");
    if (f.size > 10 * 1024 * 1024) return setPhotoErr("That photo is too large — please keep it under 10 MB.");
    setPhoto(f);
  };

  const designKey = (x: Selections) => JSON.stringify({ ...x, touched: undefined });
  const changedSinceSave = savedSnapshot !== null && designKey(s) !== savedSnapshot;

  const saveBuild = async () => {
    if (!user) return setGate(true);
    if (saving || (savedCode && !changedSinceSave)) return; // already saved, nothing new
    setSaveError(null);
    setSaving(true);
    const code = makeShareCode();
    const { error } = await supabase.from("custom_builds").insert({
      user_id: user.id,
      share_code: code,
      selections: s,
      estimate: { summary: summaryLine(s) }, // summary only — the builder never prices a piece
    });
    setSaving(false);
    if (error) return setSaveError(error.message);
    storeBuildCode(code);
    setSavedCode(code);
    setSavedSnapshot(designKey(s));
  };

  // Start a fresh design without refreshing; saved builds stay in My Bimz.
  const startAnother = () => {
    setS(defaultSelections);
    onPhoto(null);
    setSavedCode(null);
    setSavedSnapshot(null);
    setSaveError(null);
    jump(1);
  };

  const requestEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqState === "sending") return;
    if (!s.category) {
      setReqError("Please choose medical or fashion at the first step — it decides the cap and comfort options.");
      setReqState("error");
      return;
    }
    setReqState("sending");
    setReqError(null);
    setFieldErrors({});
    try {
      const payload = { ...form, selections: s };
      let res: Response;
      if (photo) {
        const fd = new FormData();
        fd.append("payload", JSON.stringify(payload));
        fd.append("photo", photo);
        res = await fetch("/api/builds/request", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/builds/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      }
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

  return (
    <>
      <section className="view v5page v5-builder">
        <ShopHero
          image="/images/banners/builder.webp"
          crumb="Build your wig"
          eyebrow="The Atelier · Custom wig builder"
          title="Build your wig, one choice at a time."
          lede="Design your piece in six steps, then request an estimate. No payment and no checkout — Bimpe confirms every detail and your quote personally."
        />

        <div className="v5-bnotice" role="note">
          <div className="v5wrap">
            <HugeiconsIcon icon={InformationCircleIcon} size={18} strokeWidth={1.7} />
            <span>
              <b>Custom builder — in progress.</b> Your design goes to Bimz exactly as chosen; previews are illustrative
              and Bimpe confirms the final details and quote.
            </span>
          </div>
        </div>

        {/* ---------- step rail ---------- */}
        <nav className="v5-shopbar v5-brail" aria-label="Builder steps">
          <div className="v5wrap v5-brail-row">
            {STEPS.map((st) => (
              <button
                key={st.n}
                type="button"
                className={`v5-brail-step${done(st.n) ? " is-done" : ""}${st.n === nextStep ? " is-next" : ""}${st.n === 6 ? " v5-brail-review" : ""}`}
                onClick={() => jump(st.n)}
              >
                <span className="v5tnum">{done(st.n) ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} /> : String(st.n).padStart(2, "0")}</span>
                {st.short}
              </button>
            ))}
          </div>
          <div className="v5-brail-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
        </nav>

        <div className="v5wrap v5-blayout">
          <div className="v5-bsteps">
            {/* 1 · category */}
            <Step n={1} title={STEPS[0].title} hint="This shapes the cap and comfort options — and how we care for you." done={done(1)}>
              <div className="v5-bjourney">
                {([
                  ["medical", "Medical & hair loss support", "Comfort-first caps, discretion and insurance/Medicaid help."],
                  ["fashion", "Fashion & personal style", "Colour, cut and texture for the joy of it."],
                ] as const).map(([k, label, note]) => (
                  <button key={k} type="button" aria-pressed={s.category === k} className="v5-bjourney-opt" onClick={() => update({ category: k }, 1)}>
                    <b>{label}</b>
                    <span>{note}</span>
                  </button>
                ))}
              </div>
            </Step>

            {/* 2 · fit & cap comfort */}
            <Step n={2} title={STEPS[1].title} hint="Not sure? Choose “advise me” or “measure me” — we'll decide together at your fitting." done={done(2)}>
              <Field label="Cap construction">
                <div className="v5-bchips">
                  {CAP_CONSTRUCTIONS.map((c) => <Chip key={c} active={s.capConstruction === c} onClick={() => update({ capConstruction: c }, 2)}>{c}</Chip>)}
                </div>
              </Field>
              <Field label="Cap size">
                <div className="v5-bchips">
                  {CAP_SIZES.map((c) => <Chip key={c} active={s.capSize === c} onClick={() => update({ capSize: c }, 2)}>{c}</Chip>)}
                </div>
              </Field>
              <Field label="Comfort options" note="Tap any that matter to you">
              <div className="v5-bswitches">
                {COMFORT.map(([k, label, note]) => {
                  const on = s[k];
                  return (
                    <button key={k} type="button" className={`v5-bswitch${on ? " on" : ""}`} onClick={() => update({ [k]: !on } as Partial<Selections>, 2)} aria-pressed={on}>
                      <span className="v5-bswitch-tx"><b>{label}</b><span>{note}</span></span>
                      <span className="v5-bswitch-track" aria-hidden="true"><span className="v5-bswitch-knob">{on ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.4} /> : null}</span></span>
                    </button>
                  );
                })}
              </div>
              </Field>
            </Step>

            {/* 3 · texture, style & length */}
            <Step n={3} title={STEPS[2].title} hint="Texture is how the hair feels; style is how it falls. They're chosen separately." done={done(3)}>
              <Field label="Texture" note="How the hair feels">
                <div className="v5-bchips">
                  {TEXTURES.filter((t) => avail.texture.has(t)).map((t) => (
                    <Chip key={t} active={s.texture === t} onClick={() => update({ texture: t }, 3)}>
                      {t} <small className="v5-bchip-note">{TEXTURE_HINT[t]}</small>
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Style" note="How it falls">
                <div className="v5-bchips">
                  {STYLES.filter((t) => avail.style.has(t)).map((t) => <Chip key={t} active={s.style === t} onClick={() => update({ style: t }, 3)}>{t}</Chip>)}
                </div>
              </Field>
              <Field label="Length" note="Measured from the crown, straightened">
                <div className="v5-bchips">
                  {LENGTHS.filter((l) => avail.lengthInches.has(l)).map((l) => (
                    <Chip key={l} active={s.lengthInches === l} onClick={() => update({ lengthInches: l }, 3)}>
                      <span className="v5tnum">{l}&quot;</span>
                    </Chip>
                  ))}
                </div>
              </Field>
              <p className="v5-bfield-foot">
                <HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.7} />
                <span>We only show combinations we have a style reference for, so your design always has a matching preview.</span>
              </p>
            </Step>

            {/* 4 · colour & highlights */}
            <Step n={4} title={STEPS[3].title} hint="Shades are a guide; Bimpe confirms the final colour with you." done={done(4)}>
              <Field label="Base colour">
                <div className="v5-bchips">
                  {BASE_COLORS.filter((c) => avail.baseColor.has(c.name)).map((c) => (
                    <Chip key={c.name} active={s.baseColor === c.name} onClick={() => update({ baseColor: c.name }, 4)}>
                      <span className="v5-bsw" style={{ background: c.swatch }} />
                      {c.name}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Highlights & roots">
                <div className="v5-bchips">
                  {COLOR_DETAILS.filter((c) => avail.colorDetail.has(c)).map((c) => <Chip key={c} active={s.colorDetail === c} onClick={() => update({ colorDetail: c }, 4)}>{c}</Chip>)}
                </div>
              </Field>
            </Step>

            {/* 5 · density, inspiration, notes */}
            <Step n={5} title={STEPS[4].title} hint="All optional. Your photo is for inspiration only — it won't change your selections." done={done(5)}>
              <Field label="Density">
                <div className="v5-bchips">
                  {DENSITIES.map((c) => <Chip key={c} active={s.density === c} onClick={() => update({ density: c }, 5)}>{c}</Chip>)}
                </div>
              </Field>
              <Field label="Inspiration photo" note="Optional">
              <div className="v5-bphoto">
                {photoUrl ? (
                  <div className="v5-bphoto-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl} alt="Your inspiration photo" />
                    <button type="button" onClick={() => onPhoto(null)} aria-label="Remove photo">
                      <HugeiconsIcon icon={Cancel01Icon} size={14} strokeWidth={2} />
                    </button>
                  </div>
                ) : null}
                <label className="v5-bphoto-pick">
                  <HugeiconsIcon icon={Image01Icon} size={18} strokeWidth={1.6} />
                  {photo ? "Choose a different photo" : "Add a photo (optional)"}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={(e) => { onPhoto(e.target.files?.[0] ?? null); if (e.target.files?.[0]) update({}, 5); e.target.value = ""; }} />
                </label>
                <span className="v5-bphoto-note">JPG, PNG, WebP or HEIC · up to 10 MB · kept private and only shared with Bimz.</span>
                {photoErr ? <em className="v5-bphoto-err">{photoErr}</em> : null}
              </div>
              </Field>
              <Field label="Notes for Bimpe" note="Optional">
              <textarea
                className="v5-bnotes"
                rows={3}
                maxLength={1500}
                value={s.notes}
                onChange={(e) => update({ notes: e.target.value }, 5)}
                placeholder="An occasion or deadline, comfort needs, anything you love or want to avoid…"
              />
              </Field>
            </Step>

            {/* 6 · review, name & request */}
            <section className="v5-bstep v5-breview" id="step-6" aria-labelledby="step-6-title">
              <div className="v5-bstep-head">
                <span className="v5-bstep-n v5tnum">06</span>
                <div>
                  <h2 id="step-6-title">{STEPS[5].title}</h2>
                  <p>Check your exact choices, name your wig if you like, and we&apos;ll reply with a personal quote. Nothing is charged.</p>
                </div>
                <span className="v5-bstep-done" aria-hidden="true">{reqState === "done" ? <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.4} /> : null}</span>
              </div>

              <div className="v5-bstep-body">
                <dl className="v5-breview-list">
                  {review.map((r) => (
                    <div key={r.label}>
                      <dt>{r.label}</dt>
                      <dd className={r.chosen ? "" : "todo"}>{r.value}</dd>
                      {reqState !== "done" && r.step < 6 ? (
                        <button type="button" className="v5-breview-edit" onClick={() => jump(r.step)} aria-label={`Edit ${r.label}`}>
                          <HugeiconsIcon icon={PencilEdit02Icon} size={15} strokeWidth={1.7} /> Edit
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
                      We&apos;ve received your exact design{reference ? <> (reference <b className="v5tnum">{reference}</b>)</> : null}
                      {s.proposedName.trim() ? <>, with your proposed name <b>“{s.proposedName.trim()}”</b></> : null}. We&apos;ll reply with a quote
                      {form.contactPref !== "Email" ? ` by ${form.contactPref.toLowerCase()}` : ""}, usually within 1–2 business days. A copy is on its way to <b>{form.email}</b>.
                    </p>
                    <p className="v5-bdone-note">Nothing has been charged. Bimpe confirms the name and quote; if you&apos;re happy, we&apos;ll send a secure invoice to confirm your order.</p>
                    <div className="v5-actions">
                      <Link className="v5btn v5btn-ink" href="/shop">Browse ready-to-wear <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
                      <Link className="v5ul v5-textlink" href="/consult">Prefer to talk it through? Book a consultation</Link>
                    </div>
                  </div>
                ) : (
                  <form className="v5-bform" onSubmit={requestEstimate} noValidate>
                    <label className="v5-bname">
                      <span>What would you like to call your wig? <small>(optional)</small></span>
                      <input type="text" maxLength={60} value={s.proposedName} onChange={(e) => setS((p) => ({ ...p, proposedName: e.target.value }))} placeholder="e.g. Sunday Best" />
                      <small>Bimpe confirms the name for your wig only.</small>
                    </label>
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
                      {/* honeypot — hidden from people, catches bots */}
                      <label className="v5-sr" aria-hidden="true">
                        Leave this empty <input type="text" name="bz_hp_x" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" value={form.hp} onChange={(e) => setForm({ ...form, hp: e.target.value })} />
                      </label>
                    </div>
                    {fieldErrors.photo ? <p className="v5-bform-err" role="alert">{fieldErrors.photo}</p> : null}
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
                      <span className="v5-bform-fine">No price, cart or checkout — Bimz replies with a quote.</span>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>

          {/* ---------- side: preview + action + summary ---------- */}
          <aside className="v5-bside">
            {/* Pinned below the sticky step bar while the steps scroll: the preview only (no inner scrolling). */}
            <div className="v5-bside-track">
            <div className="v5-bside-pin">
            <figure className="v5-bpreview">
              <div className="v5-bref">
                {preview?.status === "match" ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview.src} alt={preview.row.altText} />
                    <span className="v5-bref-label">Style reference</span>
                  </>
                ) : (
                  <div className="v5-bref-none">
                    <HugeiconsIcon icon={Image01Icon} size={30} strokeWidth={1.3} />
                    <b>{s.category ? "Preview unavailable for this combination" : "Choose medical or fashion to start"}</b>
                    <span>{s.category ? "We'll still make exactly what you choose — your selections go to Bimz as they are." : "Your saved salon-stand preview appears here when one matches your design."}</span>
                  </div>
                )}
              </div>
              <figcaption className="v5-bpreview-tag">
                <span className="v5-eyebrow v5-accent">Your design</span>
                <span>{summaryLine(s)}</span>
                <small>{preview?.status === "match" ? "Illustrative preview. Bimz will confirm your design." : "Previews are illustrative style references, not production specifications."}</small>
              </figcaption>
            </figure>
            </div>
            </div>

            <div className="v5-bprice">
              <span className="v5-eyebrow v5-accent">{reqState === "done" ? "Request sent" : "Next step"}</span>
              <p className="v5-bprice-lead">{reqState === "done" ? "Bimz has your design. We'll come back to you with a quote." : guideLine(s)}</p>
              {savedCode ? (
                <div className="v5-bsaved" role="status">
                  <span>
                    <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.2} /> Saved to My Bimz — code <b>{savedCode}</b>
                  </span>
                  <button type="button" className="v5-bsaved-new" onClick={startAnother}>Start another build</button>
                </div>
              ) : null}
              {saveError ? <div className="v5-bsaveerr" role="alert">Couldn&apos;t save — {saveError}. Please try again.</div> : null}
              <div className="v5-bcta">
                <button type="button" className="v5btn v5btn-accent" onClick={() => jump(6)}>
                  {reqState === "done" ? "View confirmation" : "Review & request an estimate"} <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  className="v5btn v5btn-ghost"
                  onClick={saveBuild}
                  disabled={saving || (!!savedCode && !changedSinceSave)}
                >
                  {saving ? "Saving…" : !savedCode ? "Save my build" : changedSinceSave ? "Save as another build" : "Saved ✓"}
                </button>
              </div>
            </div>

            <div className="v5-bsummary">
              <div className="v5-bsummary-top">
                <span className="v5-eyebrow v5-muted">Your piece so far</span>
                <span className="v5tnum">{STEPS.filter((st) => done(st.n)).length} of {STEPS.length}</span>
              </div>
              <dl className="v5-brows">
                {rows.map((r) => (
                  <div key={r.label}><dt>{r.label}</dt><dd className={r.chosen ? "" : "todo"}>{r.value}</dd></div>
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
          <b className="v5tnum">{STEPS.filter((st) => done(st.n)).length}/{STEPS.length} steps</b>
          <span>{reqState === "done" ? "Request sent" : "No payment · quote request"}</span>
        </div>
        <button type="button" onClick={() => jump(6)}>{reqState === "done" ? "View" : "Request an estimate"}</button>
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

