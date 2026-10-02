import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const PATHS = [
  {
    href: "/fashion",
    img: "/images/path-fashion.jpg",
    variant: "fashion",
    title: "Fashion & Everyday Hair",
    body: "Shop wigs, toppers, custom pieces and beauty-focused options for everyday confidence.",
    go: "Enter Fashion",
  },
  {
    href: "/medical",
    img: "/images/path-medical.jpg",
    variant: "medical",
    title: "Medical & Hair-Loss Support",
    body: "Private guidance for medical wigs, alopecia, hair loss and comfort-focused solutions.",
    go: "Enter Medical Support",
  },
];

export default function PathChooser() {
  return (
    <div className="wrap section" id="paths">
      <div className="section-head">
        <div className="eyebrow">Two ways in. One Bimz.</div>
        <h2>How can we help you today?</h2>
        <p>Choose the path that fits you, and we&apos;ll take you straight to what matters.</p>
      </div>
      <div className="paths">
        {PATHS.map((p) => (
          <Link className={`pathc ${p.variant}`} href={p.href} key={p.href}>
            <img className="pathc-bg" src={p.img} alt="" />
            <div className="pathc-glass">
              <h3>{p.title}</h3>
              <p>{p.body}</p>
              <span className="go-btn">
                {p.go}
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
