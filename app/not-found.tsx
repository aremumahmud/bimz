import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, Search01Icon } from "@hugeicons/core-free-icons";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { titleCase } from "@/lib/titleCase";

export const metadata = { title: "Page not found — Bimz Hair" };

/* 404 (v5). A 404 can be any address, so AppChrome can't route it to the v5
   shell by path: the `.v5-nf` marker hides the old header/footer via CSS
   (no flash), and this page renders the v5 masthead and footer itself. */

const COLLECTIONS = [
  { label: "Medical Wigs", href: "/medical", img: "/images/banners/medical.webp" },
  { label: "Toppers", href: "/toppers", img: "/images/banners/toppers.webp" },
  { label: "Fashion Wigs", href: "/fashion", img: "/images/banners/fashion.webp" },
  { label: "Accessories", href: "/accessories", img: "/images/banners/accessories.webp" },
];

export default function NotFound() {
  return (
    <section className="view v5page v5-nf">
      <section className="v5hero v5hero-solid v5-shopbanner">
        <Masthead />
        <div className="v5-bannerband">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/banners/404-mobile.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="v5-banner-img" src="/images/banners/404.webp" alt="" aria-hidden="true" fetchPriority="high" />
        </picture>
        <div className="v5wrap v5-shophero v5-nf-hero">
          <span className="v5eyebrow">Error 404</span>
          <h1 className="v5h1 v5-nf-title">{titleCase("This page has moved on.")}</h1>
          <p className="v5lede">
            The link may be old or mistyped. Let&apos;s get you somewhere lovely: search for a piece, or pick up from one of
            the collections below.
          </p>
          <div className="v5-nf-actions">
            <a className="v5-nf-search" href="#search">
              <HugeiconsIcon icon={Search01Icon} size={20} strokeWidth={1.7} />
              Search wigs, toppers, colours…
            </a>
          </div>
        </div>
        </div>
      </section>

      <section className="v5wrap v5-section v5-nf-body" aria-labelledby="nf-coll">
        <h2 id="nf-coll" className="v5-h2-sm">Where would you like to go?</h2>
        <ul className="v5-nf-tiles">
          {COLLECTIONS.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="v5-nf-tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.img} alt="" loading="lazy" />
                <span>
                  {c.label}
                  <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.7} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="v5-nf-links">
          <Link className="v5btn v5btn-ink" href="/guide">
            Not sure? Take the one-minute guide <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
          </Link>
          <Link className="v5ul v5-textlink" href="/consult">Book a consultation</Link>
          <Link className="v5ul v5-textlink" href="/">Back to home</Link>
        </div>
      </section>
      <Footer />
    </section>
  );
}
