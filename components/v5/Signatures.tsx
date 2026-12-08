import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { getAllProducts, formatPrice, type CatalogProduct } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

/* "The signatures." — canvas product row, filled with real Shopify products.
   Picks up to four pieces that have a photo, alternating medical / fashion so
   both paths are represented. If the catalogue can't be reached (or is empty)
   the section is omitted rather than showing placeholder products. */

function pickFour(all: CatalogProduct[]): CatalogProduct[] {
  // Wigs only: the medical category also holds toppers and accessories.
  const withImg = all.filter((p) => p.images?.length && p.availableForSale !== false && deriveAttrs(p).kind === "Wigs");
  const med = withImg.filter((p) => p.category === "medical");
  const fash = withImg.filter((p) => p.category === "fashion");
  const out: CatalogProduct[] = [];
  for (let i = 0; out.length < 4 && (i < med.length || i < fash.length); i++) {
    if (fash[i]) out.push(fash[i]);
    if (out.length < 4 && med[i]) out.push(med[i]);
  }
  return out;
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
      <div className="v5wrap v5-section v5-stack-40">
        <div className="v5-rowhead">
          <h2 className="v5-h2-sm">The signatures.</h2>
          <Link href="/fashion" className="v5ul v5-textlink v5-inline-icon">
            Shop everything <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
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
