import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ShieldUserIcon,
  FavouriteIcon,
  InvoiceIcon,
  CustomerSupportIcon,
  ArrowRight02Icon,
  Settings01Icon,
  SparklesIcon,
  RefreshIcon,
  CalendarCheckIn01Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";

/* Medical guidance sections (below the medical shop), redesigned in the v5
   canvas language. Copy, images and links are unchanged from the previous
   MedicalSections; only the presentation moved to the canvas system. */

const Arrow = () => <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />;

/* ---------------- How we help — dark "moments" grid ---------------- */
const HELP = [
  { icon: ShieldUserIcon, k: "Private appointments", p: "A confidential space in our Frisco or Oakville studio, or virtually from home. No walk-in traffic during your visit." },
  { icon: FavouriteIcon, k: "Comfort-first caps", p: "Soft, breathable constructions for sensitive scalps, with glueless and lightweight options." },
  { icon: InvoiceIcon, k: "Insurance & FSA/HSA", p: "Many plans cover a “cranial prosthesis.” We'll explain what to ask and give you the paperwork you need.", href: "/policies/insurance-guide", cta: "Read the payment guide" },
  { icon: CustomerSupportIcon, k: "Ongoing support", p: "Fitting adjustments, care guidance, and a team that remembers you when you come back." },
];

export function HowWeHelp() {
  return (
    <section className="v5-dark">
      <div className="v5wrap v5-section v5-stack-56">
        <div className="v5-rowhead">
          <div className="v5-stack-18" style={{ maxWidth: 760 }}>
            <span className="v5-eyebrow v5-accent">How we help</span>
            <h2 className="v5-h2">Care at every step</h2>
          </div>
          <p className="v5-rowhead-note v5-on2">
            Discretion, comfort and real guidance — before, during and long after your fitting.
          </p>
        </div>
        <ol className="v5-moments v5-moments-4">
          {HELP.map((h, i) => (
            <li key={h.k} className={i === 0 ? "hi" : undefined}>
              <div className="v5-moment-top">
                <span className="v5-moment-n">Nº {String(i + 1).padStart(2, "0")}</span>
                <HugeiconsIcon icon={h.icon} size={24} strokeWidth={1.5} />
              </div>
              <b>{h.k}</b>
              <span className="v5-moment-b">{h.p}</span>
              {h.href ? (
                <Link href={h.href} className="v5ul v5-moment-cta">
                  {h.cta} →
                </Link>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- What to expect — split band ---------------- */
export function ExpectBand() {
  return (
    <section className="v5-band v5-band-paper2">
      <div className="v5wrap v5-section v5-split">
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-muted">What to expect</span>
          <h2 className="v5-h2-md">A consultation that starts with listening.</h2>
          <p className="v5-body v5-muted2">
            We&apos;ll talk about where you are, what you&apos;re hoping for, and what feels
            comfortable. Then we&apos;ll try on options together — in the studio or on a video call —
            with no pressure to decide that day.
          </p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/consult">
              Book a Private Consultation <Arrow />
            </Link>
          </div>
        </div>
        <figure className="v5-figure" style={{ aspectRatio: "5 / 4" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/consult-studio-alt.jpg" alt="A consultant fitting a client's hair at a table in the Bimz Hair studio" loading="lazy" style={{ objectPosition: "62% 40%" }} />
        </figure>
      </div>
    </section>
  );
}

/* ---------------- Medical custom piece — spec list ---------------- */
const BUILD_OPTS = [
  "Fit & measurements", "Cap comfort", "Sensitive-scalp options", "Lace / top",
  "Density", "Texture", "Length", "Color", "Security & fit",
];

export function MedicalBuilderBand() {
  return (
    <section id="medbuilder-band" className="v5-band v5-band-paper3">
      <div className="v5wrap v5-section v5-split">
        <figure className="v5-figure v5-figure-portrait">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/med_BrownStraight_7614_ThreeQuarter.jpg" alt="Dark brown straight wig on a mannequin" loading="lazy" />
          <span className="v5-origin-tag">BUILT TO YOUR SPEC</span>
        </figure>
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-muted">Medical custom piece</span>
          <h2 className="v5-h2-md">Built around comfort, made for you.</h2>
          <p className="v5-body v5-muted2">
            A gentler version of our custom builder — fit and comfort first, then the look. Every
            choice is optional; we can make them together at your consultation.
          </p>
          <ol className="v5-spec">
            {BUILD_OPTS.map((o, i) => (
              <li key={o}>
                <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
                {o}
              </li>
            ))}
          </ol>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/builder">
              Start a Medical Custom Piece <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- A note from Bimz — origin-style quote ---------------- */
export function NoteFromBimz() {
  return (
    <section className="v5-band v5-band-paper2">
      <div className="v5wrap v5-section v5-split">
        <figure className="v5-figure v5-figure-portrait v5-order-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/bimpe-portrait.jpg" alt="Bimpe, founder of Bimz Hair" loading="lazy" style={{ objectPosition: "50% 20%" }} />
        </figure>
        <div className="v5-split-copy v5-gap-28">
          <span className="v5-eyebrow v5-muted">A note from Bimz</span>
          <h2 className="v5-h2-md">You don&apos;t have to navigate this alone.</h2>
          <blockquote className="v5-quote">
            “Every hair journey is personal. My team and I are here to listen, support and guide you —
            with honesty, care and no pressure.”
          </blockquote>
          <div className="v5-byline">
            <span className="v5-avatar" aria-hidden="true">B</span>
            <span>
              <b>Bimz</b>
              <small>Founder</small>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Aftercare — icon grid ---------------- */
const AFTERCARE = [
  { icon: Settings01Icon, b: "Fit adjustments", s: "Come back for a tightening or re-fit as your hair changes — no appointment fee." },
  { icon: SparklesIcon, b: "Care at home", s: "Washing, drying and storage guidance written for your specific piece." },
  { icon: RefreshIcon, b: "Maintenance visits", s: "Refresh, re-style and lace care in the studio or by mail-in." },
  { icon: CalendarCheckIn01Icon, b: "Rebooking & follow-up", s: "A gentle check-in after delivery, and easy rebooking when you're ready." },
];

export function Aftercare() {
  return (
    <section className="v5wrap v5-section v5-stack-40">
      <div className="v5-rowhead">
        <div className="v5-stack-18" style={{ maxWidth: 760 }}>
          <span className="v5-eyebrow v5-muted">Aftercare &amp; maintenance</span>
          <h2 className="v5-h2-sm">We stay with you after delivery.</h2>
        </div>
        <Link href="/resources" className="v5ul v5-textlink v5-inline-icon">
          Care guides <Arrow />
        </Link>
      </div>
      <div className="v5-promise-grid v5-after">
        {AFTERCARE.map((a) => (
          <div key={a.b}>
            <HugeiconsIcon icon={a.icon} size={24} strokeWidth={1.5} />
            <b>{a.b}</b>
            <span>{a.s}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- FAQ — numbered accordion ---------------- */
const FAQS = [
  { q: "Will my insurance cover a medical wig?", a: "Many plans cover a cranial prosthesis with a prescription from your doctor. We'll give you an itemised invoice and the letter template you need to submit." },
  { q: "Can I use my FSA or HSA?", a: "Medical wigs are typically an eligible expense. We provide receipts formatted for reimbursement." },
  { q: "What if I have a very sensitive scalp?", a: "Our medical caps are soft-lined and glueless, and we fit them in person or virtually so you can tell us exactly how it feels." },
  { q: "Is the consultation private?", a: "Always. Studio appointments are one-on-one, and virtual consultations are just you and your consultant." },
  { q: "How soon can I get a wig?", a: "Ready-to-wear styles can often go home with you the same day; custom units take longer and we'll give you a clear timeline." },
  { q: "Can someone come with me?", a: "Of course. Many clients bring a friend, partner or family member, and we're happy to speak with them too." },
];

export function MedicalFAQ() {
  return (
    <section className="v5wrap v5-section v5-faqwrap">
      <div className="v5-faq-head">
        <span className="v5-eyebrow v5-muted">Questions we hear often</span>
        <h2 className="v5-h2-md">Medical wig FAQs</h2>
        <p className="v5-muted">
          Something else on your mind? <Link className="v5ul" href="/faq" style={{ fontWeight: 700, color: "var(--v5-ink)" }}>See all FAQs</Link> or{" "}
          <Link className="v5ul" href="/booking?medical=1" style={{ fontWeight: 700, color: "var(--v5-ink)" }}>ask us privately</Link>.
        </p>
      </div>
      <div className="v5-faq">
        {FAQS.map((f, i) => (
          <details key={f.q} name="medical-faq">
            <summary>
              <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
              <b>{f.q}</b>
              <HugeiconsIcon icon={PlusSignIcon} size={20} strokeWidth={1.6} />
            </summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
