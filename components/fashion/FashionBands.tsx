import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const OPTIONS = [
  "Fit",
  "Texture",
  "Length",
  "Color",
  "Highlights",
  "Density",
  "Lace",
  "Comfort & cap",
  "Styling",
];

export function BuilderBand() {
  return (
    <div className="wrap section" id="builder-f">
      <div className="builder2">
        <div className="b2-media">
          <img src="/images/builder.jpg" alt="A stylist styling a custom wig" />
        </div>
        <div className="b2-copy">
          <div className="eyebrow">Custom wig builder</div>
          <h2>Build your own wig.</h2>
          <p>
            Choose fit, texture, length, colour, highlights, density, lace, cap comfort and styling —
            and see it come together before you order.
          </p>
          <div className="b2-opts">
            {OPTIONS.map((o) => (
              <span className="b2-chip" key={o}>
                {o}
              </span>
            ))}
          </div>
          <div className="b2-cta">
            <Link className="b2-btn" href="/builder">
              Start Building
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeatureBands() {
  return (
    <div className="wrap section">
      <div className="fx-bands">
        <div className="fx-band rose" id="rent-how">
          <img src="/images/img-013.jpg" alt="" />
          <div className="fx-band-glass">
            <div className="eyebrow">Wig rental</div>
            <h3>Rent a wig for the occasion.</h3>
            <p>A wedding, a shoot, a trip — or a gentle way to try a new length or colour before you commit.</p>
            <Link className="fx-band-btn rose" href="/rental">
              Explore Wig Rental
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
            </Link>
          </div>
        </div>
        <div className="fx-band">
          <img src="/images/consult-virtual.jpg" alt="" />
          <div className="fx-band-glass">
            <div className="eyebrow">Style consultation</div>
            <h3>Want a second opinion on your look?</h3>
            <p>Book a free style consultation — in the Frisco or Oakville studio, or online — and we&apos;ll help you choose.</p>
            <Link className="fx-band-btn" href="/consult">
              Book a Style Consultation
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
