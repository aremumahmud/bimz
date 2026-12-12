import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  CustomerSupportIcon,
  Location01Icon,
  ComputerVideoCallIcon,
  FavouriteIcon,
  PaintBrush01Icon,
  Mail01Icon,
  CallIcon,
  WhatsappIcon,
  InstagramIcon,
  YoutubeIcon,
  TiktokIcon,
  NewTwitterIcon,
} from "@hugeicons/core-free-icons";

/* Closing home sections ported from the "v5" canvas frame: origin,
   the journal, consultations, contact and the footer. Facts,
   links and contact details are the site's real ones. */

/* ---------------- Origin ---------------- */
const BELIEFS = [
  "Only 100% human hair, so it behaves like your own.",
  "Private, unhurried fittings — medical or fashion.",
  "Guidance that continues long after you take it home.",
];

/* Full story — lives on /our-story (The Bimz Experience). */
export function Origin() {
  return (
    <section id="bimz-experience" className="v5-band v5-band-paper3">
      <div className="v5wrap v5-section v5-split v5-origin">
        <div className="v5-figure v5-figure-portrait">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/bimpe-portrait.jpg" alt="Bimpe, founder of Bimz Hair" loading="lazy" />
          <span className="v5-origin-tag v5tnum">OAKVILLE → FRISCO, TX</span>
        </div>
        <div className="v5-split-copy v5-gap-28">
          <span className="v5-eyebrow v5-muted">The Bimz Experience</span>
          <h2 className="v5-h2-md">The Bimz Story</h2>
          <p className="v5-body-lg v5-muted2">
            Bimz Hair began with Bimpe and a simple frustration: buying a wig for hair loss
            shouldn&apos;t feel clinical, rushed, or like a guess. She started fitting women one at a
            time — in Oakville, Ontario, and now in Frisco, Texas — with the patience she wished the
            industry had.
          </p>
          <blockquote className="v5-quote">
            “Every hair journey is personal. My team and I are here to listen, support and guide you —
            with honesty, care and no pressure.”
          </blockquote>
          <ul className="v5-checks">
            {BELIEFS.map((b) => (
              <li key={b}>
                <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} strokeWidth={1.5} />
                {b}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* Home-page teaser: one short paragraph + "Read Our Story". */
export function BimzStory() {
  return (
    <section id="bimz-story" className="v5-band v5-band-paper3">
      <div className="v5wrap v5-section v5-split v5-origin v5-story-short">
        <div className="v5-figure v5-figure-portrait">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/bimpe-portrait.jpg" alt="Bimpe, founder of Bimz Hair" loading="lazy" />
        </div>
        <div className="v5-split-copy v5-gap-28">
          <h2 className="v5-h2-md">The Bimz Story</h2>
          <p className="v5-body-lg v5-muted2">
            Bimz Hair began with Bimpe and a simple belief: finding a wig, especially for hair loss,
            should never feel clinical, rushed or like a guess. From Oakville, Ontario to Frisco,
            Texas, she still fits every client one-on-one, with patience and care.
          </p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/our-story">
              Read Our Story <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- The Journal (real guide pages) ---------------- */
const ENTRIES = [
  { href: "/size-guide", img: "/images/consult-studio.jpg", kicker: "Fit guide", title: "How to measure your head for the right cap size." },
  { href: "/resources", img: "/images/builder.jpg", kicker: "Care", title: "Washing & storing a human-hair wig so it lasts years." },
  { href: "/medical", img: "/images/medical-band.jpg", kicker: "Medical support", title: "Preparing for hair loss during treatment, gently." },
];

export function Journal() {
  return (
    <section className="v5wrap v5-section v5-stack-40">
      <div className="v5-rowhead">
        <div className="v5-stack-18">
          <span className="v5-eyebrow v5-muted">The Journal</span>
          <h2 className="v5-h2-sm">Hair, honestly.</h2>
        </div>
        <Link href="/resources" className="v5ul v5-textlink v5-inline-icon">
          All guides <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
        </Link>
      </div>
      <div className="v5-journal">
        {ENTRIES.map((e) => (
          <Link key={e.href} href={e.href} className="v5-tile v5-journal-card">
            <span className="v5-journal-pic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="v5-lift" src={e.img} alt="" loading="lazy" />
            </span>
            <span className="v5-eyebrow v5-muted">{e.kicker}</span>
            <span className="v5-journal-title">{e.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Consultations (dark card) ---------------- */
const WAYS = [
  { icon: Location01Icon, t: "Frisco & Oakville studios", s: "Private in-person fittings" },
  { icon: ComputerVideoCallIcon, t: "Virtual, worldwide", s: "The same care, by video" },
  { icon: FavouriteIcon, t: "Medical support", s: "Compassionate hair-loss care" },
  { icon: PaintBrush01Icon, t: "Custom builder", s: "A piece made only for you" },
];

export function Consult() {
  return (
    <section id="consult" className="v5wrap v5-consult-wrap">
      <div className="v5-consult">
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-accent v5-inline-icon">
            <HugeiconsIcon icon={CustomerSupportIcon} size={18} strokeWidth={1.5} />
            Personal guidance
          </span>
          <h2 className="v5-h2-lg">Ready when you are.</h2>
          <p className="v5-body v5-on2" style={{ maxWidth: 520 }}>
            Meet privately with Bimpe or her team — in the Frisco or Oakville studio, or by video, anywhere in the
            world. No pressure, just help finding the piece that feels like yours.
          </p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-accent" href="/booking">
              Book a consultation <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
            <Link className="v5ul v5-textlink v5-on2" href="/guide">
              Not ready to talk? Find your match first
            </Link>
          </div>
        </div>
        <ul className="v5-ways">
          {WAYS.map((w) => (
            <li key={w.t}>
              <HugeiconsIcon icon={w.icon} size={22} strokeWidth={1.5} />
              <b>{w.t}</b>
              <span>{w.s}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Contact ---------------- */
const CONTACT = [
  { icon: Mail01Icon, label: "Email", value: "hello@bimzhair.com", note: "We reply within a day", href: "mailto:hello@bimzhair.com" },
  { icon: CallIcon, label: "Call or text", value: "+1 (832) 359-9658", note: "Frisco studio", href: "tel:+18323599658" },
  { icon: WhatsappIcon, label: "WhatsApp", value: "Message us", note: "For clients worldwide", href: "https://wa.me/18323599658" },
  { icon: Location01Icon, label: "Visit", value: "Frisco or Oakville", note: "Private studios · by appointment", href: "/consult" },
];

export function Contact() {
  return (
    <section className="v5wrap v5-section v5-stack-40">
      <div className="v5-stack-18">
        <span className="v5-eyebrow v5-muted">Say hello</span>
        <h2 className="v5-h2-sm">We&apos;re easy to reach.</h2>
      </div>
      <div className="v5-contact">
        {CONTACT.map((c) => {
          const external = c.href.startsWith("http");
          return (
            <a
              key={c.label}
              className="v5-tile v5-contact-card"
              href={c.href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <HugeiconsIcon icon={c.icon} size={24} strokeWidth={1.5} />
              <span>
                <small>{c.label}</small>
                <b>{c.value}</b>
                <span>{c.note}</span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
const COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "All collections", href: "/shop" },
      { label: "Medical wigs", href: "/medical" },
      { label: "Toppers", href: "/toppers" },
      { label: "Accessories", href: "/accessories" },
      { label: "Custom wigs", href: "/builder" },
      { label: "Rent a wig", href: "/rental" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "FAQs", href: "/faq" },
      { label: "Size guide", href: "/size-guide" },
      { label: "Care guide", href: "/resources" },
      { label: "Returns & exchanges", href: "/policies/returns" },
      { label: "Documents & policies", href: "/policies" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Our story", href: "/our-story" },
      { label: "Bimz on film", href: "/#film" },
      { label: "Consultations", href: "/consult" },
      { label: "Medical support", href: "/medical-support" },
      { label: "Insurance & Medicaid", href: "/policies/insurance-guide" },
      { label: "Find My Hair", href: "/guide" },
      { label: "My Bimz", href: "/profile" },
    ],
  },
];

/* Social profiles: add the real Bimz handles here. Entries with an empty href are
   hidden (the old links pointed at the platforms' home pages). */
const SOCIAL: { icon: typeof InstagramIcon; label: string; href: string }[] = [
  { icon: InstagramIcon, label: "Instagram", href: "" },
  { icon: TiktokIcon, label: "TikTok", href: "" },
  { icon: YoutubeIcon, label: "YouTube", href: "" },
  { icon: NewTwitterIcon, label: "X", href: "" },
].filter((s) => s.href);

export function Footer() {
  return (
    <footer className="v5-footer">
      <div className="v5wrap v5-footer-inner">
        <div className="v5-footer-top">
          <div className="v5-footer-brand">
            <Link href="/" aria-label="Bimz Hair — home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
            </Link>
            <p>
              Beautiful human hair, handled personally. Private fittings in Frisco, Texas, Oakville,
              Ontario and by video, worldwide — for hair loss and for the pure joy of it.
            </p>
            <address>
              Studios in Frisco, Texas &amp; Oakville, Ontario · by appointment
              <br />
              <a className="v5ul" href="mailto:hello@bimzhair.com">hello@bimzhair.com</a> ·{" "}
              <a className="v5ul" href="tel:+18323599658">+1 (832) 359-9658</a>
            </address>
            <Link className="v5btn v5btn-ghost v5-footer-book" href="/booking">
              Book a consultation <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
          </div>
          <div className="v5-footer-cols">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <span>{col.title}</span>
                {col.links.map((l) => (
                  <Link key={l.label} className="v5ul" href={l.href}>
                    {l.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="v5-footer-bar">
          <span>
            © {new Date().getFullYear()} Bimz Hair · Human hair, handled personally. ·{" "}
            <Link className="v5ul" href="/policies/returns">Appointment, order &amp; returns policy</Link> ·{" "}
            <Link className="v5ul" href="/policies/privacy">Privacy</Link>
          </span>
          <div className="v5-footer-social">
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                <HugeiconsIcon icon={s.icon} size={20} strokeWidth={1.5} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
