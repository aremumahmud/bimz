import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

// Nov-24 brief: Medical first (left on desktop / first on mobile), Fashion second.
// Fashion loses "Everyday" and is wigs-only (no toppers) wording. Fashion image
// (IMG_2943 burgundy portrait on a soft backdrop) is a separate approved-asset task.
const PATHS = [
  {
    href: "/medical-support",
    img: "/images/path-medical.jpg",
    variant: "medical",
    title: "Medical & Hair-Loss Support",
    body: "Private guidance on medical wigs and toppers for alopecia and other types of hair loss.",
    go: "Enter Medical Support",
  },
  {
    href: "/fashion",
    img: "/images/fashion-burgundy.jpg", // approved burgundy body-wave portrait (IMG_0719)
    variant: "fashion",
    title: "Fashion & Personal Style",
    body: "Explore human hair wigs in colors, cuts, and textures that suit your style.",
    go: "Enter Fashion",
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
