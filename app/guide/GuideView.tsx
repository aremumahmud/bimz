import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, HealthIcon, FavouriteIcon, SparklesIcon } from "@hugeicons/core-free-icons";
import GuideQuiz from "@/components/guide/GuideQuiz";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { getProductsByCategory, formatPrice } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";
import { titleCase } from "@/lib/titleCase";

/* Find My Hair — v5 canvas design: masthead + title band, the quiz card with
   a "real conversation" aside, then real medical pieces from Shopify. */

const REASSURE = [
  { icon: FavouriteIcon, label: "Compassionate, judgment-free support" },
  { icon: SparklesIcon, label: "Personalised recommendations" },
  { icon: HealthIcon, label: "In-person or virtual appointments" },
];

export default async function GuideView() {
  // Feature REAL medical products so the links always resolve (no invented handles).
  const meds = await getProductsByCategory("medical").catch(() => []);
  // Wigs only — the medical category also holds toppers and accessories.
  const featured = meds.filter((p) => p.availableForSale !== false && p.images[0] && deriveAttrs(p).kind === "Wigs").slice(0, 4);

  return (
    <section className="view v5page">
      <section className="v5hero v5hero-solid">
        <Masthead />
        <div className="v5-bannerband">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/banners/guide-mobile.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="v5-banner-img" src="/images/banners/guide.webp" alt="" aria-hidden="true" fetchPriority="high" />
        </picture>
        <div className="v5wrap v5-shophero">
          <div className="v5-shophero-copy">
            {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
            <nav aria-label="Breadcrumb" className="v5-crumb">
              <Link className="v5ul" href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Find My Hair</span>
            </nav>
            <span className="v5eyebrow">Find My Hair · About a minute</span>
            */}
            <h1 className="v5h1 v5-shophero-title v5-guide-title">{titleCase("A few gentle questions. A more confident you.")}</h1>
            <p className="v5lede">
              Tell us a little about what you&apos;re looking for and we&apos;ll point you to the right
              place — personal style or hair-loss support, in about a minute.
            </p>
          </div>
        </div>
        </div>
      </section>

      <section className="v5wrap v5-section v5-guide">
        <GuideQuiz />

        <aside className="v5-guide-aside">
          <figure className="v5-guide-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/guide-band.jpg" alt="A consultation at the Bimz Hair studio" />
          </figure>
          <div className="v5-guide-aside-body">
            <span className="v5-eyebrow v5-accent">Prefer a real conversation?</span>
            <h2>Talk it through with us.</h2>
            <p>
              Our team is here to listen and help you find the right piece — in our Frisco or Oakville studio, or
              virtually, whatever feels best.
            </p>
            <ul>
              {REASSURE.map((r) => (
                <li key={r.label}>
                  <HugeiconsIcon icon={r.icon} size={16} strokeWidth={1.7} />
                  {r.label}
                </li>
              ))}
            </ul>
            <Link className="v5btn v5btn-light" href="/booking">
              Book a personal consultation <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
            </Link>
          </div>
        </aside>
      </section>

      {featured.length > 0 ? (
        <section className="v5-band v5-band-paper2">
          <div className="v5wrap v5-section v5-stack-40">
            <div className="v5-rowhead">
              <div className="v5-stack-18">
                <span className="v5-eyebrow v5-muted">Featured solutions</span>
                <h2 className="v5-h2-sm">Pieces our clients start with.</h2>
              </div>
              <Link href="/medical#med-shop" className="v5ul v5-textlink v5-inline-icon">
                View all medical wigs <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
              </Link>
            </div>
            <div className="v5-products">
              {featured.map((p) => (
                <div key={p.slug} className="v5-product">
                  <Link href={`/product/${p.slug}`} className="v5-tile v5-product-pic">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="v5-lift" src={p.images[0]} alt={p.name} loading="lazy" />
                    <span className="v5-tag v5-tag-accent">Medical</span>
                  </Link>
                  <div className="v5-product-meta">
                    <div>
                      <span className="v5-product-kicker">Medical</span>
                      <Link href={`/product/${p.slug}`} className="v5-product-name">{p.name}</Link>
                      {p.length ? <span className="v5-product-sub">{p.length}</span> : null}
                    </div>
                    <span className="v5-product-price v5tnum">{formatPrice(p.price, p.currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <Footer />
    </section>
  );
}
