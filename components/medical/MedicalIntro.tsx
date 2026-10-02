import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CustomerSupportIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const FILTERS = [
  "All",
  "Straight",
  "Wavy",
  "Bob",
  "Blonde",
  "Brown",
  "Dark",
  "Grey",
  "Lace front",
  "Cap XS–L",
];

export default function MedicalIntro() {
  return (
    <section className="mx-intro">
      <div className="wrap">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Medical &amp; Hair-Loss Support
        </div>
        <div className="mx-intro-head">
          <div>
            <div className="eyebrow rose">Medical wig collection</div>
            <h1>Beautiful hair, and someone in your corner.</h1>
            <p>
              Comfort-first pieces photographed on mannequins — colour, texture and length exactly as
              the piece is. Every one can be fitted privately in the Frisco studio or on a video call.
            </p>
          </div>
          <Link className="mx-consult-cta" href="/booking?medical=1">
            <span className="mx-consult-ic" aria-hidden="true">
              <HugeiconsIcon icon={CustomerSupportIcon} size={20} strokeWidth={1.7} />
            </span>
            <span className="mx-consult-tx">
              <b>Prefer to talk it through?</b>
              <span>Book a private, unhurried consultation</span>
            </span>
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
          </Link>
        </div>
        <div className="mx-chips">
          {FILTERS.map((c, i) => (
            <button key={c} type="button" className={`mx-chip${i === 0 ? " on" : ""}`}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
