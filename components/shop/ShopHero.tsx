import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import Masthead from "@/components/v5/Masthead";
import { titleCase } from "@/lib/titleCase";

/* Shop masthead from the canvas "Shop" frame: plum ground, shared header,
   then the editorial title band. */

type Props = {
  eyebrow: string;
  title: string;
  lede: string;
  crumb: string;
  /** optional middle breadcrumb, e.g. Medical for Toppers */
  parent?: { label: string; href: string };
  /** approved banner photo (subject on the right; left side fades to burgundy) */
  image?: string;
  imagePos?: string;
  /** push the photo to the right with a soft left fade (subjects near the centre, e.g. the consultation photo) */
  imageRight?: boolean;
};

export default function ShopHero({ title, lede, image, imagePos, imageRight }: Props) {
  return (
    <section className="v5hero v5hero-solid v5-shopbanner">
      <Masthead />
      <div className={image ? "v5-bannerband" : undefined}>
      {image ? (
        <picture>
          {/* phones get the portrait version (header sits over its plain top) */}
          <source media="(max-width: 760px)" srcSet={image.replace(/\.webp$/, "-mobile.webp")} type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={`v5-banner-img${imageRight ? " v5-banner-img--right" : ""}`} src={image} alt="" aria-hidden="true" fetchPriority="high" style={imagePos ? { objectPosition: imagePos } : undefined} />
        </picture>
      ) : null}
      <div className="v5wrap v5-shophero">
        <div className="v5-shophero-copy">
          {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
          <nav aria-label="Breadcrumb" className="v5-crumb">
            <Link className="v5ul" href="/">Home</Link>
            <span aria-hidden="true">/</span>
            {parent ? (
              <>
                <Link className="v5ul" href={parent.href}>{parent.label}</Link>
                <span aria-hidden="true">/</span>
              </>
            ) : null}
            <span aria-current="page">{crumb}</span>
          </nav>
          <span className="v5eyebrow">{eyebrow}</span>
          */}
          <h1 className="v5h1 v5-shophero-title">{titleCase(title)}</h1>
          <p className="v5lede">{lede}</p>
        </div>
      </div>
      </div>
    </section>
  );
}

export function ShopConsultBand({ medical }: { medical: boolean }) {
  return (
    <section className="v5-dark">
      <div className="v5wrap v5-section v5-ctaband">
        <div className="v5-stack-18" style={{ maxWidth: 620 }}>
          <span className="v5-eyebrow v5-accent">Not sure which to choose?</span>
          <h2 className="v5-h2-sm" style={{ color: "#fff" }}>Let&apos;s find it together.</h2>
          <p className="v5-body v5-on2">
            {medical
              ? "Book a private, unhurried fitting — in Frisco, Oakville or by video — and we'll match you to comfort-first pieces made for your scalp, your hair and your life."
              : "Book a free fitting — in Frisco, Oakville or by video — and we'll match you to the pieces made for your face, your hair and your life."}
          </p>
        </div>
        <div className="v5-actions">
          <Link className="v5btn v5btn-accent" href={medical ? "/booking?medical=1" : "/booking"}>
            Book a consultation
            <span className="v5-arrowdot" style={{ background: "var(--v5-accent-ink)", color: "var(--v5-accent)" }}>
              <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </span>
          </Link>
          <Link className="v5btn v5btn-ghost" href="/guide">Take the one-minute guide</Link>
        </div>
      </div>
    </section>
  );
}
