import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ShieldUserIcon,
  FavouriteIcon,
  InvoiceIcon,
  CustomerSupportIcon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

const POINTS = [
  { icon: ShieldUserIcon, label: "Private, unhurried appointments" },
  { icon: FavouriteIcon, label: "Comfort-first cap constructions" },
  { icon: InvoiceIcon, label: "Insurance & FSA/HSA guidance" },
  { icon: CustomerSupportIcon, label: "Ongoing fit & care support" },
];

export default function MedicalBand() {
  return (
    <div className="medband2-wrap">
      <div className="wrap">
        <div className="medband2">
          <div className="mb-media">
            <img src="/images/medical-band-2k.jpg" alt="A woman with a natural medical wig, reassured with a hand on her shoulder" />
          </div>
          <div className="mb-copy">
            <div className="eyebrow">Medical &amp; hair-loss support</div>
            <h2>Care that feels like care.</h2>
            <p>
              Hair loss is personal. Whether it&apos;s alopecia, chemotherapy or thinning, you&apos;ll
              be met with discretion, patience and beautiful options — never a clinical experience.
            </p>
            <ul className="mb-points">
              {POINTS.map((p) => (
                <li key={p.label}>
                  <span className="mb-ic" aria-hidden="true">
                    <HugeiconsIcon icon={p.icon} size={18} strokeWidth={1.7} />
                  </span>
                  {p.label}
                </li>
              ))}
            </ul>
            <div className="mb-cta">
              <Link className="mb-btn" href="/medical">
                Explore Medical Support
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
              </Link>
              <span className="script">You&apos;re in good hands ♡</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
