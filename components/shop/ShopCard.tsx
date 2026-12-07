"use client";

import Link from "next/link";
import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  PlusSignIcon,
  Tick02Icon,
  ArrowUpRight01Icon,
  Calendar03Icon,
  Camera01Icon,
} from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog";
import type { Attrs } from "@/lib/shopSearch";

/* Product card from the canvas Shop frame: 4:5 photo (second photo on hover),
   tag pills, kicker / name / detail line / price, and a quick action that does
   the right thing per piece — add to bag, choose options, or enquire. */

export default function ShopCard({ p, a }: { p: CatalogProduct; a: Attrs }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const multi = (p.variants?.length ?? 0) > 1;
  const soldOut = p.availableForSale === false;
  const href = `/product/${p.slug}`;

  const detail = [
    a.inches ? `${a.inches}″` : null,
    a.texture[0] ?? a.style[0] ?? null,
    a.lace.includes("Frontal") ? "Frontal" : a.lace.includes("Closure") ? "Closure" : a.lace[0] ?? null,
  ].filter(Boolean).join(" · ");

  const quickAdd = () => {
    add(
      {
        slug: p.slug,
        merchandiseId: p.variants?.[0]?.merchandiseId,
        name: p.name,
        price: p.price,
        currency: p.currency,
        image: p.images[0],
        meta: p.meta,
        category: p.category,
      },
      1,
    );
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  let action: React.ReactNode;
  if (soldOut) {
    action = null;
  } else if (p.price == null) {
    action = (
      <Link className="v5-quick" href={`/booking?product=${encodeURIComponent(p.slug)}`} aria-label={`Enquire about ${p.name}`}>
        <HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.6} />
      </Link>
    );
  } else if (multi) {
    action = (
      <Link className="v5-quick" href={href} aria-label={`Choose options for ${p.name}`}>
        <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} strokeWidth={1.8} />
      </Link>
    );
  } else {
    action = (
      <button type="button" className={`v5-quick${added ? " is-added" : ""}`} onClick={quickAdd} aria-label={added ? `${p.name} added to bag` : `Add ${p.name} to bag`}>
        <HugeiconsIcon icon={added ? Tick02Icon : PlusSignIcon} size={18} strokeWidth={1.8} />
      </button>
    );
  }

  return (
    <article className="v5-card">
      <div className="v5-card-pic">
        <Link href={href} className="v5-tile v5-card-media" aria-label={p.name} tabIndex={-1}>
          {p.images[0] ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="v5-lift v5-card-img" src={p.images[0]} alt={p.name} loading="lazy" />
              {p.images[1] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="v5-card-img2" src={p.images[1]} alt="" aria-hidden="true" loading="lazy" />
              ) : null}
            </>
          ) : (
            <span className="v5-card-ph" aria-hidden="true">
              <HugeiconsIcon icon={Camera01Icon} size={26} strokeWidth={1.4} />
              Photography coming soon
            </span>
          )}
        </Link>
        <span className="v5-card-tags">
          {soldOut ? <span className="v5-tag v5-tag-ink">Sold out</span> : null}
          {a.length[0] && a.kind !== "Accessories" ? <span className="v5-tag v5-tag-paper">{a.length[0]}</span> : null}
          {a.kind === "Toppers" ? <span className="v5-tag v5-tag-accent">Topper</span> : null}
        </span>
        {action}
      </div>
      <div className="v5-card-meta">
        <div>
          <span className="v5-product-kicker">{p.category === "medical" ? "Medical" : a.kind === "Wigs" ? "Fashion" : a.kind}</span>
          <Link href={href} className="v5-product-name">{p.name}</Link>
          {detail ? <span className="v5-product-sub">{detail}</span> : null}
        </div>
        <span className="v5-product-price v5tnum">
          {multi && p.price != null ? <small>From</small> : null}
          {formatPrice(p.price, p.currency)}
        </span>
      </div>
    </article>
  );
}
