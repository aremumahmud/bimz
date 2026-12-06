"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Store01Icon,
  ComputerVideoCallIcon,
  Calendar03Icon,
  Clock01Icon,
  Location01Icon,
  CheckmarkCircle02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ShieldIcon,
  Camera01Icon,
} from "@hugeicons/core-free-icons";
import { useProduct } from "@/lib/useProductIndex";
import { readBuild, readBuildCode, summaryLine, estimate, formatMoney } from "@/lib/wigBuilder";
import { useClient } from "@/context/ClientContext";

const TYPES = [
  { id: "studio", icon: Store01Icon, label: "Frisco Studio", sub: "A private, hands-on fitting in Frisco, Texas" },
  // Ontario studio hidden for now.
  // { id: "ontario", icon: Store01Icon, label: "Ontario Studio", sub: "A private, in-person fitting in Ontario, Canada" },
  { id: "virtual", icon: ComputerVideoCallIcon, label: "Virtual", sub: "A video call from wherever you are" },
] as const;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type TypeId = (typeof TYPES)[number]["id"];

type AvailDay = { date: string; weekday: number; label: string; slots: { iso: string; label: string }[] };
type Avail = { timezone: string; slotMinutes: number; days: AvailDay[] };

export default function BookingView() {
  const params = useSearchParams();
  const { profile, patch } = useClient();
  const product = useProduct(params.get("product") ?? undefined);
  const isCustom = params.get("custom") === "1";
  const isMedical = product?.category === "medical" || params.get("medical") === "1";
  const [customBuild, setCustomBuild] = useState<{ summary: string; price: string } | null>(null);
  useEffect(() => {
    if (!isCustom) return;
    const b = readBuild();
    if (b) {
      const p = estimate(b);
      setCustomBuild({ summary: summaryLine(b), price: `${formatMoney(p.low)}–${formatMoney(p.high)}` });
    }
  }, [isCustom]);
  const initialType = (params.get("type") as TypeId) || null;

  const [step, setStep] = useState<number>(initialType ? 2 : 1);
  const [type, setType] = useState<TypeId | null>(initialType);
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadingAvail, setLoadingAvail] = useState(true);
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Real availability — already filtered for lead time, blackouts and taken slots.
  useEffect(() => {
    let active = true;
    fetch("/api/availability")
      .then((r) => r.json())
      .then((d) => { if (active) setAvail(d && Array.isArray(d.days) ? d : { timezone: "", slotMinutes: 60, days: [] }); })
      .catch(() => { if (active) setAvail({ timezone: "", slotMinutes: 60, days: [] }); })
      .finally(() => { if (active) setLoadingAvail(false); });
    return () => { active = false; };
  }, []);

  const chosenDay = dayIdx != null && avail ? avail.days[dayIdx] : null;
  const typeLabel = TYPES.find((t) => t.id === type)?.label;
  const dateLabel = chosenDay?.label ?? null;
  const time = slotIso && chosenDay ? (chosenDay.slots.find((s) => s.iso === slotIso)?.label ?? null) : null;

  const canContinue = step === 1 ? !!type : step === 2 ? !!slotIso : true;

  const STEPS = ["Consultation type", "Date & time", "Your details"];

  if (done) {
    return (
      <section className="view">
        <div className="wrap bkx">
          <div className="bkx-done">
            <span className="bkx-done-ic" aria-hidden="true">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} strokeWidth={1.5} />
            </span>
            <h1>Your consultation is requested.</h1>
            <p>
              We&apos;ve reserved your {typeLabel?.toLowerCase()} session
              {dateLabel ? ` on ${dateLabel} at ${time}` : ""} and will be in touch to confirm.
              If you need to change or cancel it, just let us know.
            </p>
            {product ? (
              <p className="bkx-done-piece">
                We&apos;ll have <b>{product.name}</b> ready to look at together.
              </p>
            ) : null}
            {customBuild ? (
              <p className="bkx-done-piece">
                We&apos;ll review your custom build — <b>{customBuild.summary}</b> — together.
              </p>
            ) : null}
            <div className="bkx-done-cta">
              {isMedical ? (
                <>
                  <Link className="pdx-atc atc full" href="/intake">
                    Help us prepare for you
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
                  </Link>
                  <Link className="pdx-secondary" href="/">Back home</Link>
                </>
              ) : (
                <>
                  <Link className="pdx-atc atc full" href="/fashion">Browse the collection</Link>
                  <Link className="pdx-secondary" href="/">Back home</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="view">
      <div className="wrap bkx">
        <div className="crumb">
          <Link href="/consult">Consultations</Link> &nbsp;/&nbsp; Book
        </div>
        <h1 className="bkx-title">Book a consultation</h1>

        <div className="bkx-steps">
          {STEPS.map((s, i) => (
            <span key={s} className={`bkx-step${i + 1 === step ? " on" : ""}${i + 1 < step ? " done" : ""}`}>
              <em>{i + 1 < step ? "✓" : i + 1}</em>
              {s}
            </span>
          ))}
        </div>

        <div className="bkx-grid">
          <div className="bkx-panel">
            {step === 1 ? (
              <div className="bkx-block">
                <h2>How would you like to meet?</h2>
                <p className="bkx-hint">Choose an in-person visit in Frisco or Oakville, or meet with us online.</p>
                <div className="bkx-types">
                  {TYPES.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      className={`bkx-type${type === t.id ? " on" : ""}`}
                      onClick={() => setType(t.id)}
                    >
                      <span className="bkx-type-ic" aria-hidden="true">
                        <HugeiconsIcon icon={t.icon} size={24} strokeWidth={1.6} />
                      </span>
                      <b>{t.label}</b>
                      <span>{t.sub}</span>
                    </button>
                  ))}
                  <a className="bkx-type" href="tel:+14373289860">
                    <span className="bkx-type-ic" aria-hidden="true">
                      <HugeiconsIcon icon={Store01Icon} size={24} strokeWidth={1.6} />
                    </span>
                    <b>Oakville, Ontario</b>
                    <span>In person. Call +1 (437) 328-9860 to book.</span>
                  </a>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="bkx-block">
                <h2>Pick a date &amp; time</h2>
                {loadingAvail ? (
                  <p className="bkx-hint">Loading available times…</p>
                ) : !avail || avail.days.length === 0 ? (
                  <p className="bkx-hint">No consultation times are open right now. Please check back soon, or <Link href="/consult">contact us</Link> and we&apos;ll find a time together.</p>
                ) : (
                  <>
                    <p className="bkx-hint">Only open slots appear{avail.timezone ? `, shown in ${avail.timezone.replace(/_/g, " ")} time` : ""}.</p>
                    <div className="bkx-dates">
                      {avail.days.map((d, i) => {
                        const [, mo, da] = d.date.split("-");
                        return (
                          <button
                            type="button"
                            key={d.date}
                            className={`bkx-date${dayIdx === i ? " on" : ""}`}
                            onClick={() => { setDayIdx(i); setSlotIso(null); }}
                          >
                            <em>{DAYS[d.weekday]}</em>
                            <b>{Number(da)}</b>
                            <span>{MONTHS[Number(mo) - 1]}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="bkx-times-label">
                      <HugeiconsIcon icon={Clock01Icon} size={16} strokeWidth={1.7} /> Available times
                    </div>
                    {chosenDay ? (
                      chosenDay.slots.length ? (
                        <div className="bkx-times">
                          {chosenDay.slots.map((s) => (
                            <button type="button" key={s.iso} className={`bkx-time${slotIso === s.iso ? " on" : ""}`} onClick={() => setSlotIso(s.iso)}>
                              {s.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="bkx-hint">That day just filled up — please pick another.</p>
                      )
                    ) : (
                      <p className="bkx-hint">Choose a day to see its open times.</p>
                    )}
                  </>
                )}
              </div>
            ) : null}

            {step === 3 ? (
              <form
                className="bkx-block"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (submitting) return;
                  const f = e.currentTarget;
                  const g = (id: string) => (f.elements.namedItem(id) as HTMLInputElement | null)?.value?.trim() || "";
                  const fullName = [g("fn"), g("ln")].filter(Boolean).join(" ");
                  const appointmentWhen = dateLabel && time ? `${dateLabel} · ${time}` : undefined;
                  const note = g("note");
                  patch({
                    fullName: fullName || profile.fullName,
                    email: g("em") || profile.email,
                    mobile: g("ph") || profile.mobile,
                    appointmentType: typeLabel,
                    appointmentWhen,
                  });
                  // Persist server-side BEFORE showing success (guests included);
                  // the API guards the slot and kicks off the journey.
                  setSubmitting(true);
                  setErr(null);
                  try {
                    const res = await fetch("/api/booking", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        details: { fullName: fullName || profile.fullName, email: g("em") || profile.email, mobile: g("ph") || profile.mobile, note: note || undefined },
                        appointmentType: typeLabel,
                        appointmentWhen,
                        slotStart: slotIso ?? undefined,
                        productHandle: product?.slug ?? null,
                        isCustom,
                        isMedical,
                        buildShareCode: params.get("build") ?? readBuildCode() ?? undefined,
                        prefs: {
                          journeyType: isMedical ? "medical" : "fashion",
                          length: profile.styleLength,
                          texture: profile.styleTexture,
                          colour: profile.styleColour?.join(", "),
                          notes: note || profile.hopes,
                        },
                      }),
                    });
                    const d = await res.json();
                    if (!res.ok) { setErr(d.error || "Couldn't save your booking. Please try again."); setSubmitting(false); return; }
                  } catch {
                    setErr("Couldn't reach the server. Please try again.");
                    setSubmitting(false);
                    return;
                  }
                  setSubmitting(false);
                  setDone(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <h2>Your details</h2>
                <p className="bkx-hint">
                  So we can confirm and send a reminder. We&apos;ll reuse these across your intake and forms —
                  you won&apos;t enter them again.
                </p>
                <div className="bkx-two">
                  <div className="ckx-field">
                    <label htmlFor="fn">First name</label>
                    <input id="fn" name="fn" type="text" required placeholder="First name" defaultValue={profile.fullName?.split(" ")[0]} />
                  </div>
                  <div className="ckx-field">
                    <label htmlFor="ln">Last name</label>
                    <input id="ln" name="ln" type="text" required placeholder="Last name" defaultValue={profile.fullName?.split(" ").slice(1).join(" ")} />
                  </div>
                </div>
                <div className="ckx-field">
                  <label htmlFor="em">Email</label>
                  <input id="em" name="em" type="email" required placeholder="you@email.com" defaultValue={profile.email} />
                </div>
                <div className="ckx-field">
                  <label htmlFor="ph">Phone</label>
                  <input id="ph" name="ph" type="tel" placeholder="For reminders & updates" defaultValue={profile.mobile} />
                </div>
                <div className="ckx-field">
                  <label htmlFor="nt">Anything you&apos;d like us to know? (optional)</label>
                  <textarea id="nt" rows={3} placeholder="Where you are in your journey, questions, hopes…" />
                </div>
                <div className="bkx-safe">
                  <HugeiconsIcon icon={ShieldIcon} size={18} strokeWidth={1.6} />
                  Private &amp; judgment-free. Nothing here is diagnostic — anything you&apos;d rather say in
                  person can wait.
                </div>
                <div className="bkx-nav">
                  <button type="button" className="bkx-back" onClick={() => setStep(2)}>
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Back
                  </button>
                  <button type="submit" className="bkx-next" disabled={submitting}>
                    {submitting ? "Saving…" : "Request consultation"}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
                  </button>
                </div>
                {err ? <p className="bkx-err">{err}</p> : null}
              </form>
            ) : null}

            {step < 3 ? (
              <div className="bkx-nav">
                {step > 1 ? (
                  <button type="button" className="bkx-back" onClick={() => setStep(step - 1)}>
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Back
                  </button>
                ) : (
                  <Link className="bkx-back" href="/consult">
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> Consultation options
                  </Link>
                )}
                <button
                  type="button"
                  className="bkx-next"
                  disabled={!canContinue}
                  onClick={() => setStep(step + 1)}
                >
                  Continue
                  <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
                </button>
              </div>
            ) : null}
          </div>

          <aside className="bkx-summary">
            <h3>Your consultation</h3>
            {product ? (
              <div className="bkx-piece">
                <span className="bkx-piece-thumb">
                  {product.image ? (
                    <img src={product.image} alt={product.name} />
                  ) : (
                    <HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={1.4} />
                  )}
                </span>
                <span className="bkx-piece-tx">
                  <em>Piece of interest</em>
                  <b>{product.name}</b>
                  {product.meta ? <span>{product.meta}</span> : null}
                </span>
              </div>
            ) : null}
            {customBuild ? (
              <div className="bkx-piece">
                <span className="bkx-piece-thumb custom" aria-hidden="true">
                  <HugeiconsIcon icon={Store01Icon} size={18} strokeWidth={1.5} />
                </span>
                <span className="bkx-piece-tx">
                  <em>Your custom build</em>
                  <b>{customBuild.summary}</b>
                  <span>Estimate {customBuild.price} · confirmed with you</span>
                </span>
              </div>
            ) : null}
            <dl className="bkx-sum-dl">
              <dt>Type</dt>
              <dd>{typeLabel ?? "—"}</dd>
              <dt>
                <HugeiconsIcon icon={Calendar03Icon} size={13} strokeWidth={1.7} /> Date
              </dt>
              <dd>{dateLabel ?? "—"}</dd>
              <dt>
                <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={1.7} /> Time
              </dt>
              <dd>{time ?? "—"}</dd>
              <dt>
                <HugeiconsIcon icon={Location01Icon} size={13} strokeWidth={1.7} /> Where
              </dt>
              <dd>{type === "virtual" ? "Video call" : "Frisco, Texas"}</dd>
            </dl>
            <p className="bkx-sum-note">Free · about 45 minutes · no obligation to decide that day.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
