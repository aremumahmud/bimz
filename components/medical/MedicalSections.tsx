import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ShieldUserIcon,
  FavouriteIcon,
  InvoiceIcon,
  CustomerSupportIcon,
  ArrowUpRight01Icon,
  Settings01Icon,
  SparklesIcon,
  RefreshIcon,
  CalendarCheckIn01Icon,
} from "@hugeicons/core-free-icons";
import { medicalLive } from "@/lib/medicalLive";

const HELP = [
  { icon: ShieldUserIcon, k: "Private appointments", p: "A confidential space in our Frisco studio, or virtually from home. No walk-in traffic during your visit." },
  { icon: FavouriteIcon, k: "Comfort-first caps", p: "Soft, breathable constructions for sensitive scalps, with glueless and lightweight options." },
  { icon: InvoiceIcon, k: "Insurance & FSA/HSA", p: "Many plans cover a “cranial prosthesis.” We'll explain what to ask and give you the paperwork you need." },
  { icon: CustomerSupportIcon, k: "Ongoing support", p: "Fitting adjustments, care guidance, and a team that remembers you when you come back." },
];

const AFTERCARE = [
  { icon: Settings01Icon, b: "Fit adjustments", s: "Come back for a tightening or re-fit as your hair changes — no appointment fee." },
  { icon: SparklesIcon, b: "Care at home", s: "Washing, drying and storage guidance written for your specific piece." },
  { icon: RefreshIcon, b: "Maintenance visits", s: "Refresh, re-style and lace care in the studio or by mail-in." },
  { icon: CalendarCheckIn01Icon, b: "Rebooking & follow-up", s: "A gentle check-in after delivery, and easy rebooking when you're ready." },
];

const FAQS = [
  { q: "Will my insurance cover a medical wig?", a: "Many plans cover a cranial prosthesis with a prescription from your doctor. We'll give you an itemised invoice and the letter template you need to submit. (Wording to be confirmed with Bimz.)" },
  { q: "Can I use my FSA or HSA?", a: "Medical wigs are typically an eligible expense. We provide receipts formatted for reimbursement. (To be confirmed with Bimz.)" },
  { q: "What if I have a very sensitive scalp?", a: "Our medical caps are soft-lined and glueless, and we fit them in person or virtually so you can tell us exactly how it feels." },
  { q: "Is the consultation private?", a: "Always. Studio appointments are one-on-one, and virtual consultations are just you and your consultant." },
  { q: "How soon can I get a wig?", a: "Ready-to-wear styles can often go home with you the same day; custom units take longer and we'll give you a clear timeline." },
  { q: "Can someone come with me?", a: "Of course. Many clients bring a friend, partner or family member, and we're happy to speak with them too." },
];

const BUILD_OPTS = [
  "Fit & measurements", "Cap comfort", "Sensitive-scalp options", "Lace / top",
  "Density", "Texture", "Length", "Color", "Security & fit",
];

export function HowWeHelp() {
  return (
    <div className="wrap section">
      <div className="section-head"><div className="eyebrow rose">How we help</div><h2>Care at every step</h2></div>
      <div className="mx-help">
        {HELP.map((h, i) => (
          <div className="mx-help-card" key={h.k}>
            <span className="mx-help-ic" aria-hidden="true">
              <HugeiconsIcon icon={h.icon} size={22} strokeWidth={1.6} />
            </span>
            <span className="mx-help-n">{String(i + 1).padStart(2, "0")}</span>
            <b>{h.k}</b>
            <p>{h.p}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AlsoInCollection() {
  return (
    <div className="wrap section">
      <div className="mx-shop-head">
        <div>
          <div className="eyebrow rose">Also in the current Bimz collection</div>
          <h2>Listed as suited to chemo or alopecia</h2>
        </div>
        <Link className="mx-shop-link" href="/medical#med-shop">
          Photos to follow from image cleanup
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
        </Link>
      </div>
      <div className="mx-live">
        {medicalLive.map((it) => (
          <div className="mx-live-card" key={it.name}>
            <span className="mx-live-len">{it.len}</span>
            <b>{it.name}</b>
            <span className="mx-live-col">{it.colour}</span>
            <span className="mx-live-price">{it.price}</span>
          </div>
        ))}
      </div>
      <p className="mx-note">
        Names, lengths, colours and CAD prices as listed on bimzhair.com; each listing states
        suitability for chemo or alopecia. Toppers will populate the Toppers row next.
      </p>
    </div>
  );
}

export function MedicalBuilderBand() {
  return (
    <div className="wrap section" id="medbuilder-band">
      <div className="builder2 rose">
        <div className="b2-media">
          <img src="/images/med_BrownStraight_7614_ThreeQuarter.jpg" alt="Dark brown straight wig on a mannequin" />
        </div>
        <div className="b2-copy">
          <div className="eyebrow">Medical custom piece</div>
          <h2>Built around comfort, made for you.</h2>
          <p>
            A gentler version of our custom builder — fit and comfort first, then the look. Every
            choice is optional; we can make them together at your consultation.
          </p>
          <div className="b2-opts">
            {BUILD_OPTS.map((o) => (
              <span className="b2-chip" key={o}>{o}</span>
            ))}
          </div>
          <div className="b2-cta">
            <Link className="b2-btn light" href="/medical-builder">
              Start a Medical Custom Piece
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExpectBand() {
  return (
    <div className="wrap section">
      <div className="mx-expect">
        <img src="/images/img-010.jpg" alt="" />
        <div className="mx-expect-glass">
          <div className="eyebrow rose">What to expect</div>
          <h3>A consultation that starts with listening.</h3>
          <p>
            We&apos;ll talk about where you are, what you&apos;re hoping for, and what feels
            comfortable. Then we&apos;ll try on options together — in the studio or on a video call —
            with no pressure to decide that day.
          </p>
          <Link className="mx-expect-btn" href="/consult">
            Book a Private Consultation
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function NoteFromBimz() {
  return (
    <div className="wrap section">
      <div className="mx-note-card">
        <div className="mx-note-media">
          <img src="/images/img-012.jpg" alt="Bimz, founder of Bimz Hair" />
        </div>
        <div className="mx-note-copy">
          <div className="eyebrow rose">A note from Bimz</div>
          <h2>You don&apos;t have to navigate this alone.</h2>
          <blockquote>
            Every hair journey is personal. My team and I are here to listen, support and guide you —
            with honesty, care and no pressure.
            <footer>
              <span className="mx-note-avatar" aria-hidden="true">B</span>
              <span className="mx-note-by"><b>Bimz</b><span>Founder</span></span>
            </footer>
          </blockquote>
        </div>
      </div>
    </div>
  );
}

export function Aftercare() {
  return (
    <div className="wrap section">
      <div className="section-head"><div className="eyebrow rose">Aftercare &amp; maintenance</div><h2>We stay with you after delivery.</h2></div>
      <div className="mx-after">
        {AFTERCARE.map((a) => (
          <div className="mx-after-card" key={a.b}>
            <span className="mx-after-ic" aria-hidden="true">
              <HugeiconsIcon icon={a.icon} size={20} strokeWidth={1.6} />
            </span>
            <b>{a.b}</b>
            <span>{a.s}</span>
          </div>
        ))}
      </div>
      <p className="mx-note">Aftercare terms to be confirmed with Bimz; shown for direction.</p>
    </div>
  );
}

export function MedicalFAQ() {
  return (
    <div className="wrap section" style={{ paddingBottom: 96 }}>
      <div className="section-head"><div className="eyebrow rose">Questions we hear often</div><h2>Medical wig FAQs</h2></div>
      <div className="mx-faq">
        {FAQS.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
