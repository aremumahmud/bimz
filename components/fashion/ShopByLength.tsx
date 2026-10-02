import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { formatPrice, type CatalogProduct } from "@/lib/catalog";
import AddToCart from "@/components/cart/AddToCart";

// Order the length groups the way the store is browsed.
const GROUP_ORDER: { key: string; title: string; note: string }[] = [
  { key: "Short", title: "Short", note: "Chin to shoulder — light, easy, everyday." },
  { key: "Mid", title: "Mid-length", note: "Shoulder to collarbone — the most-loved lengths." },
  { key: "Long", title: "Long", note: "Past the chest — soft movement and drama." },
  { key: "Extra long", title: "Extra long", note: "Waist-skimming statement lengths." },
  { key: "Toppers", title: "Toppers", note: "Crown coverage and added volume." },
  { key: "Accessories", title: "Accessories", note: "Caps, care and the finishing touches." },
];

function ProductCard({ p }: { p: CatalogProduct }) {
  const hasImage = p.images.length > 0;
  const multi = (p.variants?.length ?? 0) > 1;
  return (
    <article className="pcardx2">
      <Link className="pcardx2-media" href={`/product/${p.slug}`}>
        {p.length ? <span className="pcardx2-len">{p.length}</span> : null}
        {hasImage ? (
          <img src={p.images[0]} alt={p.name} loading="lazy" />
        ) : (
          <span className="pcardx2-ph" aria-hidden="true">
            <HugeiconsIcon icon={Camera01Icon} size={26} strokeWidth={1.4} />
            <em>Photography coming soon</em>
          </span>
        )}
      </Link>
      <div className="pcardx2-body">
        <h3>
          <Link href={`/product/${p.slug}`}>{p.name}</Link>
        </h3>
        {p.meta ? <p className="pcardx2-meta">{p.meta}</p> : null}
        <div className="pcardx2-price">
          {multi ? "From " : ""}
          {formatPrice(p.price, p.currency)}
        </div>
        <div className="pcardx2-acts">
          {multi ? (
            <Link className="atc compact pcardx2-primary" href={`/product/${p.slug}`}>
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={1.8} />
              Choose options
            </Link>
          ) : (
            <AddToCart
              item={{
                slug: p.slug,
                merchandiseId: p.variants?.[0]?.merchandiseId,
                name: p.name,
                price: p.price,
                currency: p.currency,
                image: p.images[0],
                meta: p.meta,
                category: "fashion",
              }}
              variant="compact"
              className="pcardx2-primary"
            />
          )}
          <Link className="pcardx2-ghost" href={`/product/${p.slug}`} aria-label={`View ${p.name}`}>
            Details
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function ShopByLength({ products }: { products: CatalogProduct[] }) {
  const groups = GROUP_ORDER.map((g) => ({
    ...g,
    items: products.filter((p) => p.length === g.key),
  })).filter((g) => g.items.length > 0);

  // Anything without a recognised length bucket goes into a catch-all.
  const bucketed = new Set(groups.flatMap((g) => g.items.map((p) => p.slug)));
  const rest = products.filter((p) => !bucketed.has(p.slug));

  return (
    <div className="wrap fx-shop" id="fash-shop">
      {groups.map((g) => (
        <section className="fx-group" key={g.title}>
          <div className="fx-group-head">
            <h2>{g.title}</h2>
            <span>{g.note}</span>
          </div>
          <div className="fx-grid">
            {g.items.map((p) => (
              <ProductCard p={p} key={p.slug} />
            ))}
          </div>
        </section>
      ))}
      {rest.length > 0 ? (
        <section className="fx-group">
          <div className="fx-group-head">
            <h2>More pieces</h2>
            <span>The rest of the collection.</span>
          </div>
          <div className="fx-grid">
            {rest.map((p) => (
              <ProductCard p={p} key={p.slug} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
