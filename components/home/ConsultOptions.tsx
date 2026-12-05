import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Store01Icon, ComputerVideoCallIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const OPTIONS = [
  {
    img: "/images/consult-studio.jpg",
    alt: "In-person fitting at the Bimz Hair studio",
    icon: Store01Icon,
    eyebrow: "In person",
    title: "Frisco Studio",
    body: "A private, hands-on fitting in our Frisco, Texas studio — with time to try, adjust and get it right.",
    go: "Book in person",
    href: "/booking?type=studio", // deep-link straight to in-person booking (skips the chooser)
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

export default function ConsultOptions() {
  return (
    <div className="wrap section" id="consult-home">
      <div className="section-head">
        <div className="eyebrow">Personal guidance</div>
        <h2>Confidence Reimagined</h2>
        <p>Start Your Confidence with Bimz Hair Today.</p>
      </div>
      <div className="consult2">
        {OPTIONS.map((o) => (
          <Link className="ccard" href={o.href} key={o.title}>
            <div className="ccard-media">
              <img src={o.img} alt={o.alt} />
              <span className="ccard-badge" aria-hidden="true">
                <HugeiconsIcon icon={o.icon} size={20} strokeWidth={1.7} />
              </span>
            </div>
            <div className="ccard-body">
              <div className="eyebrow">{o.eyebrow}</div>
              <h3>{o.title}</h3>
              <p>{o.body}</p>
              <span className="ccard-go">
                {o.go}
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
