import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Store01Icon,
  ComputerVideoCallIcon,
  ArrowUpRight01Icon,
  BubbleChatIcon,
  FavouriteIcon,
  SparklesIcon,
  ShieldIcon,
  Mail01Icon,
  CallIcon,
  WhatsappIcon,
} from "@hugeicons/core-free-icons";

const OPTIONS = [
  {
    id: "studio",
    icon: Store01Icon,
    img: "/images/consult-studio.jpg",
    eyebrow: "In person · USA",
    title: "Frisco Studio",
    body: "A private, hands-on fitting in our Frisco, Texas studio — time to try, adjust and get it exactly right.",
    href: "/booking?type=studio",
  },
  {
    id: "ontario",
    icon: Store01Icon,
    img: "/images/consult-studio.jpg",
    eyebrow: "In person · Canada",
    title: "Ontario Studio",
    body: "A private, in-person fitting in Ontario, Canada — the same unhurried, hands-on experience, closer to home.",
    href: "/booking?type=ontario",
  },
  {
    id: "virtual",
    icon: ComputerVideoCallIcon,
    img: "/images/consult-virtual.jpg",
    eyebrow: "Virtual",
    title: "Online Consultation",
    body: "The same expert guidance from the comfort of home — a video call, wherever you are in the world.",
    href: "/booking?type=virtual",
  },
];

const EXPECT = [
  { icon: BubbleChatIcon, title: "We listen first", body: "We start with where you are and what you're hoping for — no scripts, no pressure." },
  { icon: SparklesIcon, title: "We try options together", body: "See colour, texture and length on you, and narrow it down at your pace." },
  { icon: FavouriteIcon, title: "You leave sure", body: "A clear recommendation and next steps — decide when you're ready, not before." },
];

const CONTACT = [
  { icon: Mail01Icon, label: "Email", value: "hello@bimzhair.com", href: "mailto:hello@bimzhair.com" },
  { icon: CallIcon, label: "Call or text", value: "+1 (832) 359-9658", href: "tel:+18323599658" },
  { icon: WhatsappIcon, label: "WhatsApp", value: "Message us", href: "https://wa.me/18323599658" },
];

export default function ConsultView() {
  return (
    <section className="view">
      <div className="wrap csx-intro">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Consultations
        </div>
        <div className="eyebrow">Personal guidance</div>
        <h1>Book your personal consultation.</h1>
        <p>
          One-on-one time with someone who listens first — in our Frisco studio or from wherever you
          are. Free, unhurried, and with no obligation to decide that day.
        </p>
      </div>

      <div className="wrap csx-options">
        {OPTIONS.map((o) => (
          <Link className="csx-card" href={o.href} key={o.id}>
            <div className="csx-card-media">
              <img src={o.img} alt={o.title} />
              <span className="csx-card-badge" aria-hidden="true">
                <HugeiconsIcon icon={o.icon} size={22} strokeWidth={1.7} />
              </span>
            </div>
            <div className="csx-card-body">
              <div className="eyebrow">{o.eyebrow}</div>
              <h2>{o.title}</h2>
              <p>{o.body}</p>
              <span className="csx-card-go">
                Choose {o.title}
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
              </span>
            </div>
          </Link>
        ))}
      </div>

      <div className="wrap section">
        <div className="section-head">
          <div className="eyebrow">What to expect</div>
          <h2>A consultation that starts with listening.</h2>
        </div>
        <div className="csx-expect">
          {EXPECT.map((e, i) => (
            <div className="csx-expect-card" key={e.title}>
              <span className="csx-expect-ic" aria-hidden="true">
                <HugeiconsIcon icon={e.icon} size={22} strokeWidth={1.6} />
              </span>
              <span className="csx-expect-n">{String(i + 1).padStart(2, "0")}</span>
              <b>{e.title}</b>
              <p>{e.body}</p>
            </div>
          ))}
        </div>
        <div className="csx-safe">
          <HugeiconsIcon icon={ShieldIcon} size={20} strokeWidth={1.6} />
          Private &amp; judgment-free. Medical consultations are one-on-one; virtual sessions are just
          you and your consultant.
        </div>
      </div>

      <div className="wrap section" style={{ paddingBottom: 96 }}>
        <div className="section-head">
          <div className="eyebrow">Rather reach out first?</div>
          <h2>We&apos;re a message away.</h2>
        </div>
        <div className="csx-contact">
          {CONTACT.map((c) => (
            <a className="csx-contact-card" href={c.href} key={c.label}>
              <span className="csx-contact-ic" aria-hidden="true">
                <HugeiconsIcon icon={c.icon} size={20} strokeWidth={1.7} />
              </span>
              <span className="csx-contact-tx">
                <small>{c.label}</small>
                <b>{c.value}</b>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
