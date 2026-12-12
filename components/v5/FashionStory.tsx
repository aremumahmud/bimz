import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, CustomerSupportIcon } from "@hugeicons/core-free-icons";

/* Fashion sections below the shop, redesigned in the v5 canvas language:
   the custom wig builder band and the style-consultation card. (The wig
   rental band was removed from this page.) */

const Arrow = () => <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />;

const OPTIONS = ["Fit", "Texture", "Length", "Color", "Highlights", "Density", "Lace", "Comfort & cap", "Styling"];

export function BuilderBand() {
  return (
    <section id="builder-f" className="v5-band v5-band-paper3">
      <div className="v5wrap v5-section v5-split">
        <figure className="v5-figure v5-figure-portrait">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/builder.jpg" alt="A stylist styling a custom wig" loading="lazy" style={{ objectPosition: "50% 30%" }} />
          <span className="v5-origin-tag">MADE TO ORDER</span>
        </figure>
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-muted">Custom wig builder</span>
          <h2 className="v5-h2-md">Build your own wig.</h2>
          <p className="v5-body v5-muted2">
            Choose fit, texture, length, colour, highlights, density, lace, cap comfort and styling —
            then review it and request an estimate. No payment until you&apos;ve agreed a quote.
          </p>
          <ol className="v5-spec">
            {OPTIONS.map((o, i) => (
              <li key={o}>
                <span className="v5tnum">{String(i + 1).padStart(2, "0")}</span>
                {o}
              </li>
            ))}
          </ol>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/builder">
              Start Building <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StyleConsult() {
  return (
    <section className="v5wrap v5-consult-wrap">
      <div className="v5-consult v5-stylecard">
        <div className="v5-split-copy">
          <span className="v5-eyebrow v5-accent v5-inline-icon">
            <HugeiconsIcon icon={CustomerSupportIcon} size={18} strokeWidth={1.5} />
            Style consultation
          </span>
          <h2 className="v5-h2-lg">Want a second opinion on your look?</h2>
          <p className="v5-body v5-on2" style={{ maxWidth: 520 }}>
            Book a free style consultation — in the Frisco or Oakville studio, or online — and we&apos;ll help you
            choose.
          </p>
          <div className="v5-actions">
            <Link className="v5btn v5btn-accent" href="/consult">
              Book a Style Consultation <Arrow />
            </Link>
            <Link className="v5ul v5-textlink v5-on2" href="/guide">
              Or take the one-minute guide
            </Link>
          </div>
        </div>
        <figure className="v5-stylecard-pic">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/consult-virtual-alt.jpg" alt="A client on a virtual style consultation from home" loading="lazy" />
        </figure>
      </div>
    </section>
  );
}
