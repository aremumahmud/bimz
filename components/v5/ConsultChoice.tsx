import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Store01Icon, ComputerVideoCallIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

/* "Confidence Reimagined" — the in-person / virtual consultation chooser,
   restyled in the v5 canvas language (large photo tiles with a paper label
   panel, 900 Satoshi titles). Each card deep-links straight into its booking
   flow, skipping the booking chooser. */

const OPTIONS = [
  {
    img: "/images/consult-studio.jpg",
    alt: "In-person fitting at the Bimz Hair studio",
    icon: Store01Icon,
    eyebrow: "In person",
    title: "Frisco & Oakville Studios",
    body: "A private, hands-on fitting in Frisco, Texas or Oakville, Ontario — with time to try, adjust and get it right.",
    go: "Book in person",
    href: "/booking",
  },
  {
    img: "/images/consult-virtual.jpg",
    alt: "A woman on a virtual consultation from home",
    icon: ComputerVideoCallIcon,
    eyebrow: "Virtual",
    title: "Online Consultation",
    body: "The same expert guidance from the comfort of home — a video call, wherever you are in the world.",
    go: "Book virtual",
    href: "/booking?type=virtual",
  },
];

export default function ConsultChoice() {
  return (
    <section id="consult-home" className="v5wrap v5-section v5-stack-40">
      <div className="v5-rowhead">
        <div className="v5-stack-18" style={{ maxWidth: 760 }}>
          <span className="v5-eyebrow v5-muted">Personal guidance</span>
          <h2 className="v5-h2">Confidence Reimagined</h2>
        </div>
        <p className="v5-rowhead-note v5-muted">Start Your Confidence with Bimz Hair Today.</p>
      </div>
      <div className="v5-choice">
        {OPTIONS.map((o) => (
          <Link key={o.title} href={o.href} className="v5-tile v5-choice-card">
            <span className="v5-choice-pic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="v5-lift" src={o.img} alt={o.alt} loading="lazy" />
              <span className="v5-choice-badge" aria-hidden="true">
                <HugeiconsIcon icon={o.icon} size={20} strokeWidth={1.6} />
              </span>
            </span>
            <span className="v5-choice-body">
              <span className="v5-eyebrow v5-muted">{o.eyebrow}</span>
              <span className="v5-choice-title">{o.title}</span>
              <span className="v5-choice-text">{o.body}</span>
              <span className="v5btn v5btn-ink v5-choice-go">
                {o.go}
                <span className="v5-arrowdot v5-arrowdot-accent">
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
                </span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
