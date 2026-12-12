import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import ShopHero, { ShopConsultBand } from "@/components/shop/ShopHero";
import { Footer } from "@/components/v5/HomeClose";
import { getAllProducts, type CatalogProduct } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

export const dynamic = "force-dynamic"; // live Shopify data on every load (see lib/shopify/client.ts)
export const metadata = { title: "Shop all collections — Bimz Hair" };

/* Collections overview — where "Shop Hair", "Shop wigs & toppers", "All wigs"
   and "Shop everything" land. Each collection keeps its own landing page;
   length, texture and colour are handled by the filters on those pages. */

type Coll = { href: string; name: string; kicker: string; blurb: string; img?: string; pos?: string; count: number };

export default async function Page() {
  let all: CatalogProduct[] = [];
  try {
    all = await getAllProducts();
  } catch {
    all = [];
  }
  const kindOf = (p: CatalogProduct) => deriveAttrs(p).kind;
  const medWigs = all.filter((p) => p.category === "medical" && kindOf(p) === "Wigs");
  const toppers = all.filter((p) => kindOf(p) === "Toppers");
  const fashion = all.filter((p) => p.category === "fashion" && kindOf(p) === "Wigs");
  const accessories = all.filter((p) => kindOf(p) === "Accessories");

  const COLLS: Coll[] = [
    { href: "/medical", name: "Medical Wigs", kicker: "Medical & Hair Loss Support", blurb: "Comfort-first human-hair wigs for alopecia, chemotherapy and thinning, fitted privately.", img: "/images/coll-medical-v5.jpg", pos: "55% 28%", count: medWigs.length },
    { href: "/toppers", name: "Toppers", kicker: "Medical & Hair Loss Support", blurb: "Lift, volume and crown coverage in Small, Medium and Large bases.", img: "/images/coll-toppers.jpg", count: toppers.length },
    { href: "/fashion", name: "Fashion Wigs", kicker: "Fashion & Personal Style", blurb: "Ready-to-wear human-hair wigs in every length, texture and colour.", img: "/images/fashion-burgundy.jpg", pos: "50% 20%", count: fashion.length },
    { href: "/accessories", name: "Accessories", kicker: "Wear & care", blurb: "Wig caps, grips and care essentials that keep your piece secure and lasting.", img: "/images/banners/accessories.webp", pos: "70% 50%", count: accessories.length },
  ];

  return (
    <section className="view v5page">
      <ShopHero
        crumb="Shop"
        eyebrow="The Shop · All collections"
        title="Shop all collections."
        lede="Choose where to start. Every collection has its own page, with filters for length, texture, colour and cap."
      />
      <section className="v5wrap v5-section v5-shopall" aria-label="Collections">
        <div className="v5-zz">
          {COLLS.map((c, i) => (
            <article key={c.href} className={`v5-zz-row${i % 2 ? " v5-zz-flip" : ""}`}>
              <Link href={c.href} className="v5-tile v5-zz-pic" aria-label={c.name} tabIndex={-1}>
                {c.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="v5-lift" src={c.img} alt="" style={c.pos ? { objectPosition: c.pos } : undefined} loading="lazy" />
                ) : null}
              </Link>
              <div className="v5-zz-copy">
                <span className="v5tnum v5-zz-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="v5-eyebrow v5-muted">{c.kicker}</span>
                <h2 className="v5-h2-md">{c.name}</h2>
                <p className="v5-body v5-muted">{c.blurb}</p>
                {c.count ? <span className="v5-zz-count v5tnum">{c.count} piece{c.count === 1 ? "" : "s"}</span> : null}
                <Link className="v5btn v5btn-ink v5-zz-go" href={c.href}>
                  Shop {c.name}
                  <span className="v5-arrowdot v5-arrowdot-accent">
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} strokeWidth={1.5} />
                  </span>
                </Link>
              </div>
            </article>
          ))}
        </div>
        <Link href="/builder" className="v5-shopall-custom">
          <span>
            <b>Looking for something made just for you?</b>
            <span>Design a custom wig and request an estimate. Bimz confirms every detail with you.</span>
          </span>
          <span className="v5ul">Build your custom wig →</span>
        </Link>
      </section>
      <ShopConsultBand medical={false} />
      <Footer />
    </section>
  );
}
