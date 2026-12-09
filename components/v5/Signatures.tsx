import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { getAllProducts, formatPrice, type CatalogProduct } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

/* "Featured Wigs" — canvas product row, filled with real Shopify products.
   Picks up to four pieces that have a photo, alternating medical / fashion so
   both paths are represented. If the catalogue can't be reached (or is empty)
   the section is omitted rather than showing placeholder products. */

function pickFour(all: CatalogProduct[]): CatalogProduct[] {
  // Wigs only: the medical category also holds toppers and accessories.
  const withImg = all.filter((p) => p.images?.length && p.availableForSale !== false && deriveAttrs(p).kind === "Wigs");
  const med = withImg.filter((p) => p.category === "medical");
  const fash = withImg.filter((p) => p.category === "fashion");
  // Two medical first, then two fashion; top up from the other side if one is short.
  const m = med.slice(0, 2);
  const f = fash.slice(0, 2);
  const extraM = med.slice(2, 2 + (2 - f.length));
  const extraF = fash.slice(2, 2 + (2 - m.length));
  return [...m, ...extraM, ...f, ...extraF].slice(0, 4);
}

export default async function Signatures() {
  let items: CatalogProduct[] = [];
  try {
    items = pickFour(await getAllProducts());
  } catch {
    items = [];
  }
  if (items.length === 0) return null;

  return (
    <section className="v5-band v5-band-paper2">
      <div className="v5wrap v5wide v5-section v5-stack-40">
        <div className="v5-rowhead">
          <h2 className="v5-h2-sm">Featured Wigs</h2>
          <Link href="/shop" className="v5ul v5-textlink v5-inline-icon">
            Shop all collections <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
          </Link>
        </div>
        <div className="v5-products">
          {items.map((p) => (
            <div key={p.slug} className="v5-product">
              <Link href={`/product/${p.slug}`} className="v5-tile v5-product-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="v5-lift" src={p.images[0]} alt={p.name} loading="lazy" />
                {p.category === "medical" ? <span className="v5-tag v5-tag-accent">Medical</span> : null}
              </Link>
              <div className="v5-product-meta">
                <div>
                  <span className="v5-product-kicker">{p.category === "medical" ? "Medical" : "Fashion"}</span>
                  <Link href={`/product/${p.slug}`} className="v5-product-name">
                    {p.name}
                  </Link>
                  {p.length ? <span className="v5-product-sub">{p.length}</span> : null}
                </div>
                <span className="v5-product-price v5tnum">{formatPrice(p.price, p.currency)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
