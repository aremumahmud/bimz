import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog";
import AddToCart from "@/components/cart/AddToCart";

export default function ProductCard({ p }: { p: CatalogProduct }) {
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
