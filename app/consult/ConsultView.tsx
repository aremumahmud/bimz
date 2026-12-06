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
  { icon: ShieldIcon, title: "A warm, private welcome", body: "Enjoy a relaxed, one-on-one consultation where you can feel comfortable being yourself." },
  { icon: BubbleChatIcon, title: "Understanding your hair needs", body: "We talk through your hair concerns, lifestyle, preferences and the look you want." },
  { icon: SparklesIcon, title: "Finding your match", body: "Explore and try on human hair wigs and toppers in different colours, lengths and styles." },
  { icon: FavouriteIcon, title: "Personalised fitting", body: "We help you find the right cap size, construction and fit for comfort and a natural-looking finish." },
  { icon: SparklesIcon, title: "Styling and hair care", body: "Learn how to wear, style and care for your wig or topper after your consultation." },
  { icon: ShieldIcon, title: "Medical wig guidance", body: "For medical-related hair loss, we can explain cranial prosthesis options and what documentation to ask your insurance provider about. Coverage varies by plan." },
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
          One-on-one time with someone who listens first. Meet in person in Frisco, Texas, or Oakville, Ontario, or book a virtual consultation from home. Free, unhurried, and with no obligation to decide that day.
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
        <a className="csx-card" href="tel:+14373289860" style={{ gridColumn: "1 / -1" }}>
          <div className="csx-card-body">
            <div className="eyebrow">In person · Canada</div>
            <h2>Oakville, Ontario</h2>
            <p>Meet with us in person by appointment. Call the Oakville team to choose a date and time.</p>
            <span className="csx-card-go">
              Call to book in Oakville: +1 (437) 328-9860
            </span>
          </div>
        </a>
      </div>

      <div className="wrap section">
        <div className="section-head">
          <div className="eyebrow">The Bimz Experience</div>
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
          Private &amp; judgment-free. There is no obligation to purchase after your consultation.
        </div>
      </div>

      <section className="wrap section" aria-labelledby="consult-online-shopping">
        <div className="section-head">
          <div className="eyebrow">Shopping online?</div>
          <h2 id="consult-online-shopping">We can help from wherever you are.</h2>
          <p>
            In a virtual consultation, we can help you choose between a wig and a topper,
            understand cap construction and sizes, measure your head, and select a colour,
            length, texture and density that fit your lifestyle and budget. We can also show
            you how to wear and care for your new piece.
          </p>
          <p>
            Already know what you want? You can shop directly without booking. If you have a
            question before you order, get in touch and we&apos;ll help you choose.
          </p>
        </div>
        <div className="csx-contact">
          <Link className="csx-contact-card" href="/booking?type=virtual">Book a virtual consultation</Link>
          <Link className="csx-contact-card" href="/fashion#fash-shop">Shop wigs and toppers</Link>
          <Link className="csx-contact-card" href="mailto:hello@bimzhair.com">Email us for help</Link>
        </div>
      </section>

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
