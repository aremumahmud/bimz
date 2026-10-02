import { HugeiconsIcon } from "@hugeicons/react";
import { Mail01Icon, CallIcon, WhatsappIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const CARDS = [
  {
    icon: Mail01Icon,
    label: "Email",
    value: "hello@bimzhair.com",
    note: "We reply within a day",
    href: "mailto:hello@bimzhair.com",
    accent: "purple" as const,
  },
  {
    icon: CallIcon,
    label: "Call or text",
    value: "+1 (832) 359-9658",
    note: "Frisco studio",
    href: "tel:+18323599658",
    accent: "rose" as const,
  },
  {
    icon: WhatsappIcon,
    label: "WhatsApp",
    value: "Message us",
    note: "For clients worldwide",
    href: "https://wa.me/18323599658",
    accent: "purple" as const,
  },
];

export default function Contact() {
  return (
    <section className="contact2-wrap">
      <div className="wrap">
        <div className="contact2">
          {CARDS.map((c) => (
            <a className={`contact2-card ${c.accent}`} href={c.href} key={c.label}>
              <span className="contact2-ic" aria-hidden="true">
                <HugeiconsIcon icon={c.icon} size={22} strokeWidth={1.7} />
              </span>
              <div className="contact2-tx">
                <small>{c.label}</small>
                <b>{c.value}</b>
                <span>{c.note}</span>
              </div>
              <span className="contact2-arrow" aria-hidden="true">
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
