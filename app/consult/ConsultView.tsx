import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Store01Icon,
  ComputerVideoCallIcon,
  ArrowUpRight01Icon,
  ArrowRight02Icon,
  BubbleChatIcon,
  FavouriteIcon,
  SparklesIcon,
  ShieldIcon,
  Mail01Icon,
  CallIcon,
  WhatsappIcon,
  Location01Icon,
} from "@hugeicons/core-free-icons";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { Fitting } from "@/components/v5/HomeStory";
import { titleCase } from "@/lib/titleCase";

/* Consultations — v5 canvas design. Copy, booking deep links, the Oakville
   call-to-book line and contact routes are unchanged from the previous page. */

const OPTIONS = [
  {
    id: "studio",
    icon: Store01Icon,
    img: "/images/consult-studio.jpg",
    alt: "An in-person fitting at the Bimz Hair studio in Frisco",
    eyebrow: "In person · USA",
    title: "Frisco Studio",
    body: "A private, hands-on fitting in our Frisco, Texas studio — time to try, adjust and get it exactly right.",
    href: "/booking?type=studio",
  },
  {
    id: "virtual",
    icon: ComputerVideoCallIcon,
    img: "/images/consult-virtual.jpg",
    alt: "A client on a virtual consultation from home",
    eyebrow: "Virtual",
    title: "Online Consultation",
    body: "The same expert guidance from the comfort of home — a video call, wherever you are in the world.",
    href: "/booking?type=virtual",
  },
];

const EXPECT = [
  { icon: ShieldIcon, title: "A warm, private welcome", body: "Enjoy a relaxed, one-on-one consultation where you can feel comfortable being yourself." },
  { icon: BubbleChatIcon, title: "Understanding your hair needs", body: "We talk through your hair concerns, lifestyle, preferences and the look you want." },
  { icon: SparklesIcon, title: "Finding your match", body: "Explore and try on human hair wigs and toppers in different colours, lengths and styles." },
  { icon: FavouriteIcon, title: "Personalised fitting", body: "We help you find the right cap size, construction and fit for comfort and a natural-looking finish." },
  { icon: SparklesIcon, title: "Styling and hair care", body: "Learn how to wear, style and care for your wig or topper after your consultation." },
  { icon: ShieldIcon, title: "Medical wig guidance", body: "For medical-related hair loss, we can explain cranial prosthesis options and what documentation to ask your insurance provider about. Coverage varies by plan." },
];

const ONLINE = [
  { label: "Book a virtual consultation", href: "/booking?type=virtual" },
  { label: "Shop all collections", href: "/shop" },
  { label: "Email us for help", href: "mailto:hello@bimzhair.com" },
];

const CONTACT = [
  { icon: Mail01Icon, label: "Email", value: "hello@bimzhair.com", note: "We reply within a day", href: "mailto:hello@bimzhair.com" },
  { icon: CallIcon, label: "Call or text", value: "+1 (832) 359-9658", note: "Frisco studio", href: "tel:+18323599658" },
  { icon: WhatsappIcon, label: "WhatsApp", value: "Message us", note: "For clients worldwide", href: "https://wa.me/18323599658" },
];

export default function ConsultView() {
  return (
    <section className="view v5page">
      {/* ---------- masthead + title band ---------- */}
      <section className="v5hero v5hero-solid">
        <Masthead />
        <div className="v5-bannerband">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/banners/consult-mobile.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="v5-banner-img v5-banner-img--right" src="/images/banners/consult.webp" alt="" aria-hidden="true" fetchPriority="high" />
        </picture>
        <div className="v5wrap v5-shophero">
          <div className="v5-shophero-copy">
            {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
            <nav aria-label="Breadcrumb" className="v5-crumb">
              <Link className="v5ul" href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Consultations</span>
            </nav>
            <span className="v5eyebrow">Personal guidance</span>
            */}
            <h1 className="v5h1 v5-shophero-title">{titleCase("Book your personal consultation.")}</h1>
            <p className="v5lede">
              One-on-one time with someone who listens first. Meet in person in Frisco, Texas, or
              Oakville, Ontario, or book a virtual consultation from home. Free, unhurried, and with no
              obligation to decide that day.
            </p>
          </div>
          <div className="v5-shophero-count">
            <span>Free</span>
            <span>no obligation to buy</span>
          </div>
        </div>
        </div>
      </section>

      {/* ---------- where to meet ---------- */}
      <section className="v5wrap v5-section v5-stack-40" id="consult-options">
        <div className="v5-rowhead">
          <div className="v5-stack-18" style={{ maxWidth: 760 }}>
            <span className="v5-eyebrow v5-muted">Choose how to meet</span>
            <h2 className="v5-h2">In the studio, or from home.</h2>
          </div>
          <p className="v5-rowhead-note v5-muted">
            Each option takes you straight into booking — pick a time that suits you.
          </p>
        </div>
        <div className="v5-choice">
          {OPTIONS.map((o) => (
            <Link key={o.id} href={o.href} className="v5-tile v5-choice-card">
              <span className="v5-choice-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="v5-lift" src={o.img} alt={o.alt} />
                <span className="v5-choice-badge" aria-hidden="true">
                  <HugeiconsIcon icon={o.icon} size={20} strokeWidth={1.6} />
                </span>
              </span>
              <span className="v5-choice-body">
                <span className="v5-eyebrow v5-muted">{o.eyebrow}</span>
                <span className="v5-choice-title">{o.title}</span>
                <span className="v5-choice-text">{o.body}</span>
                <span className="v5btn v5btn-ink v5-choice-go">
                  Choose {o.title}
                  <span className="v5-arrowdot v5-arrowdot-accent">
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
                  </span>
                </span>
              </span>
            </Link>
          ))}
        </div>
        <a className="v5-tile v5-oakville" href="tel:+14373289860">
          <span className="v5-oakville-ic" aria-hidden="true">
            <HugeiconsIcon icon={Location01Icon} size={22} strokeWidth={1.6} />
          </span>
          <span className="v5-oakville-tx">
            <span className="v5-eyebrow v5-accent">In person · Canada</span>
            <b>Oakville, Ontario</b>
            <span>Meet with us in person by appointment. Call the Oakville team to choose a date and time.</span>
          </span>
          <span className="v5btn v5btn-light v5-oakville-go">
            Call to book in Oakville: <span className="v5tnum">+1 (437) 328-9860</span>
          </span>
        </a>
      </section>

      {/* ---------- the Bimz experience ---------- */}
      <section className="v5-dark">
        <div className="v5wrap v5-section v5-stack-56">
          <div className="v5-rowhead">
            <div className="v5-stack-18" style={{ maxWidth: 760 }}>
              <span className="v5-eyebrow v5-accent">The Bimz Experience</span>
              <h2 className="v5-h2">A consultation that starts with listening.</h2>
            </div>
            <p className="v5-rowhead-note v5-on2">Six things you can count on, from hello to your first wear.</p>
          </div>
          <ol className="v5-moments v5-moments-6">
            {EXPECT.map((e, i) => (
              <li key={e.title} className={i === 0 ? "hi" : undefined}>
                <div className="v5-moment-top">
                  <span className="v5-moment-n">{String(i + 1).padStart(2, "0")}</span>
                  <HugeiconsIcon icon={e.icon} size={24} strokeWidth={1.5} />
                </div>
                <b>{e.title}</b>
                <span className="v5-moment-b">{e.body}</span>
              </li>
            ))}
          </ol>
          <p className="v5-safe">
            <HugeiconsIcon icon={ShieldIcon} size={20} strokeWidth={1.6} />
            Private &amp; judgment-free. There is no obligation to purchase after your consultation.
          </p>
        </div>
      </section>

      {/* ---------- the full five-step fitting journey (moved from the home page) ---------- */}
      <Fitting />

      {/* ---------- shopping online ---------- */}
      <section className="v5-band v5-band-paper2" aria-labelledby="consult-online-shopping">
        <div className="v5wrap v5-section v5-split v5-online">
          <div className="v5-split-copy">
            <span className="v5-eyebrow v5-muted">Shopping online?</span>
            <h2 className="v5-h2-md" id="consult-online-shopping">We can help from wherever you are.</h2>
            <p className="v5-body v5-muted2">
              In a virtual consultation, we can help you choose between a wig and a topper,
              understand cap construction and sizes, measure your head, and select a colour,
              length, texture and density that fit your lifestyle and budget. We can also show
              you how to wear and care for your new piece.
            </p>
            <p className="v5-body v5-muted2">
              Already know what you want? You can shop directly without booking. If you have a
              question before you order, get in touch and we&apos;ll help you choose.
            </p>
          </div>
          <ul className="v5-arrowlist">
            {ONLINE.map((l, i) => (
              <li key={l.label}>
                <Link href={l.href}>
                  <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
                  <b>{l.label}</b>
                  <span className="v5-arrowdot" aria-hidden="true">
                    <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- reach out ---------- */}
      <section className="v5wrap v5-section v5-stack-40">
        <div className="v5-stack-18">
          <span className="v5-eyebrow v5-muted">Rather reach out first?</span>
          <h2 className="v5-h2-sm">We&apos;re a message away.</h2>
        </div>
        <div className="v5-contact">
          {CONTACT.map((c) => {
            const external = c.href.startsWith("http");
            return (
              <a key={c.label} className="v5-tile v5-contact-card" href={c.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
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

      <Footer />
    </section>
  );
}
