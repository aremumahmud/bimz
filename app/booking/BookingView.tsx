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
import { readBuild, readBuildCode, summaryLine } from "@/lib/wigBuilder";
import { useClient } from "@/context/ClientContext";
import { useAuth } from "@/context/AuthContext";
import ShopHero from "@/components/shop/ShopHero";
import { FALLBACK_STUDIOS, telHref, type Studio } from "@/lib/studioTypes";
import Insider from "@/components/v5/Insider";
import { Footer } from "@/components/v5/HomeClose";

// Studios come from Admin → Availability (/api/studios); the built-in list shows
// until that loads. A "type" is "virtual" or a studio id.
const VIRTUAL = { id: "virtual", label: "Virtual", sub: "A video call from wherever you are" } as const;
type PublicStudio = Pick<Studio, "id" | "name" | "place" | "blurb" | "phone" | "booking" | "isPrimary">;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type TypeId = string;

/** "Central Time", "Eastern Time"… for a timezone id (falls back to the id). */
function tzName(tz: string): string {
  try {
    const n = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longGeneric" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
    if (n) return n.replace(/ Time$/, " time");
  } catch { /* unknown zone */ }
  return `${tz.replace(/_/g, " ")} time`;
}

type AvailDay = { date: string; weekday: number; label: string; slots: { iso: string; label: string }[] };
type Avail = { timezone: string; slotMinutes: number; days: AvailDay[] };

export default function BookingView() {
  const params = useSearchParams();
  const { profile, patch } = useClient();
  const { user } = useAuth();
  const product = useProduct(params.get("product") ?? undefined);
  const isCustom = params.get("custom") === "1";
  // Medical (hair-loss care) or fashion: chosen on step 1 and saved on the booking,
  // so the admin knows which forms to expect. Pre-selected from the best signal.
  const hinted: "medical" | "fashion" | null =
    params.get("medical") === "1" || params.get("kind") === "medical" || product?.category === "medical" ? "medical"
    : params.get("kind") === "fashion" || product?.category === "fashion" ? "fashion"
    : null;
  const [kind, setKind] = useState<"medical" | "fashion" | null>(hinted);
  useEffect(() => {
    if (kind) return;
    const fromBuild = (readBuild()?.category as string | undefined) ?? null;
    const lf = (profile.lookingFor || "").toLowerCase();
    const guess =
      fromBuild === "medical" || fromBuild === "fashion" ? fromBuild
      : profile.focus === "medical" || profile.focus === "fashion" ? profile.focus
      : /medical|hair-loss|hair loss/.test(lf) ? "medical"
      : /fashion|style|everyday/.test(lf) ? "fashion"
      : null;
    if (guess) setKind(guess as "medical" | "fashion");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.focus, profile.lookingFor]);
  const isMedical = kind === "medical";
  const [customBuild, setCustomBuild] = useState<{ summary: string } | null>(null);
  useEffect(() => {
    if (!isCustom) return;
    // Custom builds are quote-request only: show the design, never a price.
    const b = readBuild();
    if (b) setCustomBuild({ summary: summaryLine(b) });
  }, [isCustom]);
  const [studios, setStudios] = useState<PublicStudio[]>(FALLBACK_STUDIOS);
  const [studiosLoaded, setStudiosLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/studios")
      .then((r) => r.json())
      .then((d) => { if (active && Array.isArray(d.studios) && d.studios.length) setStudios(d.studios); })
      .catch(() => {})
      .finally(() => { if (active) setStudiosLoaded(true); });
    return () => { active = false; };
  }, []);
  const onlineStudios = studios.filter((x) => x.booking === "online");
  const phoneStudios = studios.filter((x) => x.booking === "phone" && x.phone);
  // ?type=virtual | <studio id> | studio (= the main studio, older links)
  const typeParam = params.get("type");
  const initialType: TypeId | null = typeParam === "studio" ? (FALLBACK_STUDIOS.find((x) => x.isPrimary)?.id ?? null) : typeParam || null;
  // Reschedule: /booking?change=<bookingId>&was=<old time>&type=… (from My Bimz → "Change").
  const changeId = params.get("change");
  const changeWas = params.get("was");
  const changeToken = params.get("token");
  // Aftercare visit: /booking?purpose=aftercare[&piece=<order>] (from My Bimz → Aftercare).
  const isAftercare = params.get("purpose") === "aftercare";
  const aftercarePiece = params.get("piece");
  const AFTERCARE_NEEDS = ["Fit adjustment", "Wash & restyle", "Lace or cap care", "Something else"] as const;
  const [aftercareNeed, setAftercareNeed] = useState<string | null>(null);

  const [step, setStep] = useState<number>(initialType && (hinted || params.get("purpose") === "aftercare" || params.get("change")) ? 2 : 1);
  const [type, setType] = useState<TypeId | null>(initialType);
  const [avail, setAvail] = useState<Avail | null>(null);
  const [loadingAvail, setLoadingAvail] = useState(true);
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  // Show the next 12 open days first (calmer), with "Show more dates" for the rest.
  const [allDates, setAllDates] = useState(false);
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Real availability for the chosen studio (video calls use the main studio's
  // calendar) — already filtered for lead time, blackouts and taken slots.
  const calendar = type && type !== "virtual" ? type : null;
  useEffect(() => {
    let active = true;
    setLoadingAvail(true);
    setDayIdx(null);
    setSlotIso(null);
    fetch(calendar ? `/api/availability?studio=${encodeURIComponent(calendar)}` : "/api/availability")
      .then((r) => r.json())
      .then((d) => { if (active) setAvail(d && Array.isArray(d.days) ? d : { timezone: "", slotMinutes: 60, days: [] }); })
      .catch(() => { if (active) setAvail({ timezone: "", slotMinutes: 60, days: [] }); })
      .finally(() => { if (active) setLoadingAvail(false); });
    return () => { active = false; };
  }, [calendar]);

  const chosenDay = dayIdx != null && avail ? avail.days[dayIdx] : null;
  const chosenStudio = type && type !== "virtual" ? studios.find((x) => x.id === type) ?? null : null;
  // A link to a studio that doesn't take online bookings (any more): back to the chooser.
  useEffect(() => {
    if (!studiosLoaded) return;
    if (type && type !== "virtual" && !studios.some((x) => x.id === type && x.booking === "online")) { setType(null); setStep(1); }
  }, [type, studios, studiosLoaded]);
  const baseTypeLabel = type === "virtual" ? VIRTUAL.label : chosenStudio?.name;
  const typeLabel = baseTypeLabel && isAftercare ? `Aftercare visit · ${baseTypeLabel}` : baseTypeLabel;
  const dateLabel = chosenDay?.label ?? null;
  const time = slotIso && chosenDay ? (chosenDay.slots.find((s) => s.iso === slotIso)?.label ?? null) : null;

  const needsKind = !isAftercare && !changeId;
  const canContinue = step === 1 ? !!type && (!needsKind || !!kind) : step === 2 ? !!slotIso : true;

  const STEPS = [isAftercare ? "Visit type" : "Consultation type", "Date & time", "Your details"];

  if (done) {
    return (
      <section className="view v5page">
        <ShopHero
          image="/images/banners/consult.webp"
        imageRight
          crumb="Book"
          eyebrow="Consultations"
          title={changeId ? "All changed." : "Thank you."}
          lede={changeId ? "Your new time is with the Bimz team. We'll be in touch shortly to confirm." : "Your request is with the Bimz team. We'll be in touch shortly to confirm."}
        />
        <div className="v5wrap v5-section bkx">
          <div className="bkx-done">
            <span className="bkx-done-ic" aria-hidden="true">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} strokeWidth={1.5} />
            </span>
            <h1>{changeId ? "Your consultation has been moved." : isAftercare ? "Your aftercare visit is requested." : "Your consultation is requested."}</h1>
            <p>
              We&apos;ve reserved your {isAftercare ? "aftercare visit" : baseTypeLabel && /virtual|online/i.test(baseTypeLabel) ? "virtual" : baseTypeLabel}{isAftercare && baseTypeLabel ? ` (${/virtual|online/i.test(baseTypeLabel) ? "by video" : baseTypeLabel})` : ""}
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
                  <Link className="v5btn v5btn-ink" href="/intake">
                    Help us prepare for you
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
                  </Link>
                  {user ? <Link className="v5ul v5-textlink" href="/profile">Back to My Bimz</Link> : <Link className="v5ul v5-textlink" href="/">Back home</Link>}
                </>
              ) : (
                <>
                  <Link className="v5btn v5btn-ink" href="/shop">Browse the collections</Link>
                  {user ? <Link className="v5ul v5-textlink" href="/profile">Back to My Bimz</Link> : <Link className="v5ul v5-textlink" href="/">Back home</Link>}
                </>
              )}
            </div>
          </div>
        </div>
        <Insider />
        <Footer />
      </section>
    );
  }

  return (
    <section className="view v5page">
      <ShopHero
        image="/images/banners/consult.webp"
        imageRight
        crumb="Book"
        eyebrow="Consultations"
        title={changeId ? "Change your consultation." : isAftercare ? "Book an aftercare visit." : "Book your consultation."}
        lede={
          changeId
            ? "Pick a new time that suits you. Your current appointment stays in place until the new one is saved."
            : isAftercare
              ? "Fit adjustments, a refresh or lace care for your piece. Adjustments are free, in the Frisco or Oakville studio, or by video."
              : "Free, private and unhurried. Choose how you'd like to meet, pick a time, and we'll take care of the rest."
        }
      />
      <div className="v5wrap v5-section bkx">
        {isAftercare && !changeId ? (
          <p className="bkx-change" role="status">
            <HugeiconsIcon icon={ShieldIcon} size={18} strokeWidth={1.7} />
            <span>
              This is an <b>aftercare visit</b>{aftercarePiece ? <> for your piece from order <b>{aftercarePiece}</b></> : null}. Tell us what you need on the last step so we can prepare.
            </span>
          </p>
        ) : null}
        {changeId ? (
          <p className="bkx-change" role="status">
            <HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.7} />
            <span>
              You&apos;re moving your consultation{changeWas ? <> on <b>{changeWas}</b></> : null}. Choose a new time below.
            </span>
          </p>
        ) : null}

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
            {step === 1 && needsKind ? (
              <div className="bkx-block bkx-kind">
                <h2>What&apos;s the consultation for?</h2>
                <p className="bkx-hint">This helps us prepare the right things for you. You can change your mind at any time.</p>
                <div className="bkx-types bkx-kinds" role="radiogroup" aria-label="Consultation for">
                  <button type="button" role="radio" aria-checked={kind === "medical"} className={`bkx-type${kind === "medical" ? " on" : ""}`} onClick={() => setKind("medical")}>
                    <b>Hair-loss care</b>
                    <span>Medical wigs and toppers for alopecia, chemotherapy, thinning or other hair loss. Private and comfort-first.</span>
                  </button>
                  <button type="button" role="radio" aria-checked={kind === "fashion"} className={`bkx-type${kind === "fashion" ? " on" : ""}`} onClick={() => setKind("fashion")}>
                    <b>Personal style</b>
                    <span>A new look, length or colour, a custom piece, or help choosing your first wig.</span>
                  </button>
                </div>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="bkx-block">
                <h2>How would you like to meet?</h2>
                <p className="bkx-hint">
                  Choose an in-person visit
                  {[...onlineStudios, ...phoneStudios].length ? ` in ${[...onlineStudios, ...phoneStudios].map((x) => x.place.split(",")[0]).join(" or ")}` : ""}, or meet with us online.
                </p>
                <div className="bkx-types">
                  {onlineStudios.map((st) => (
                    <button type="button" key={st.id} className={`bkx-type${type === st.id ? " on" : ""}`} onClick={() => setType(st.id)}>
                      <span className="bkx-type-ic" aria-hidden="true">
                        <HugeiconsIcon icon={Store01Icon} size={24} strokeWidth={1.6} />
                      </span>
                      <b>{st.name}</b>
                      <span>{st.blurb || `A private, in-person fitting in ${st.place}`}</span>
                    </button>
                  ))}
                  <button type="button" className={`bkx-type${type === VIRTUAL.id ? " on" : ""}`} onClick={() => setType(VIRTUAL.id)}>
                    <span className="bkx-type-ic" aria-hidden="true">
                      <HugeiconsIcon icon={ComputerVideoCallIcon} size={24} strokeWidth={1.6} />
                    </span>
                    <b>{VIRTUAL.label}</b>
                    <span>{VIRTUAL.sub}</span>
                  </button>
                  {phoneStudios.map((st) => (
                    <a className="bkx-type" key={st.id} href={telHref(st.phone!)}>
                      <span className="bkx-type-ic" aria-hidden="true">
                        <HugeiconsIcon icon={Store01Icon} size={24} strokeWidth={1.6} />
                      </span>
                      <b>{st.place}</b>
                      <span>In person. Call {st.phone} to book.</span>
                    </a>
                  ))}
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
                    <p className="bkx-hint">Only open slots appear{avail.timezone ? `, shown in ${tzName(avail.timezone)}` : ""}.</p>
                    <div className="bkx-dates">
                      {avail.days.map((d, i) => {
                        if (!allDates && i >= 12 && dayIdx !== i) return null;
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
                    {!allDates && avail.days.length > 12 ? (
                      <button type="button" className="bkx-more" onClick={() => setAllDates(true)}>
                        Show more dates ({avail.days.length - 12})
                      </button>
                    ) : null}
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
                        studioId: type ?? undefined,
                        productHandle: product?.slug ?? null,
                        isCustom,
                        isMedical,
                        buildShareCode: params.get("build") ?? readBuildCode() ?? undefined,
                        rescheduleOf: changeId ?? undefined,
                        rescheduleToken: changeToken ?? undefined,
                        purpose: isAftercare ? "aftercare" : undefined,
                        aftercareNeed: isAftercare ? aftercareNeed ?? undefined : undefined,
                        aftercarePiece: isAftercare ? aftercarePiece ?? undefined : undefined,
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
                {isAftercare ? (
                  <div className="ckx-field">
                    <label id="ac-need">What would you like help with?</label>
                    <div className="bkx-needs" role="radiogroup" aria-labelledby="ac-need">
                      {AFTERCARE_NEEDS.map((n) => (
                        <button key={n} type="button" role="radio" aria-checked={aftercareNeed === n} className={aftercareNeed === n ? "on" : undefined} onClick={() => setAftercareNeed(n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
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
                  <textarea id="nt" name="note" rows={3} placeholder="Where you are in your journey, questions, hopes…" />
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
                  <Link className="bkx-back" href={isAftercare ? "/profile?tab=aftercare" : "/consult"}>
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={15} strokeWidth={2} /> {isAftercare ? "Back to My Bimz" : "Consultation options"}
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
            <h3>{isAftercare ? "Your aftercare visit" : "Your consultation"}</h3>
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
                  <span>Quote on request · confirmed with you</span>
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
              <dd>{type === "virtual" ? "Video call" : chosenStudio?.place ?? "—"}</dd>
            </dl>
            <p className="bkx-sum-note">{isAftercare ? "Fit adjustments are free. We'll confirm timing and anything else your piece needs before your visit." : "Free · about 45 minutes · no obligation to decide that day."}</p>
          </aside>
        </div>
      </div>
      <Insider />
      <Footer />
    </section>
  );
}
