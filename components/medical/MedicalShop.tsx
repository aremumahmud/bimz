"use client";

import Link from "next/link";
import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowUpRight01Icon, RulerIcon } from "@hugeicons/core-free-icons";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog";
import { matchChip } from "@/lib/shopFilter";
import AddToCart from "@/components/cart/AddToCart";

const FILTERS = ["All", "Straight", "Wavy", "Bob", "Blonde", "Brown", "Dark", "Grey", "Lace front", "Cap XS–L"];

function MedCard({ p, index }: { p: CatalogProduct; index: number }) {
  const hasImage = p.images.length > 0;
  const multi = (p.variants?.length ?? 0) > 1;
  return (
    <article className="mcard">
      <Link className="mcard-main" href={`/product/${p.slug}`}>
        {hasImage ? <img src={p.images[0]} alt={p.name} loading="lazy" /> : null}
        {p.conf ? (
          <span className={`mcard-flag ${p.conf === "Medium" ? "ok" : "rev"}`}>
            {p.conf === "Medium" ? "Possible match" : "Needs review"}
          </span>
        ) : null}
      </Link>
      {p.images.length > 1 ? (
        <div className="mcard-thumbs">
          {p.images.slice(1, 4).map((src) => (
            <img src={src} alt="" key={src} loading="lazy" />
          ))}
        </div>
      ) : null}
      <div className="mcard-body">
        <span className="mcard-tmp">Medical piece {String(index + 1).padStart(2, "0")}</span>
        <h3>
          <Link href={`/product/${p.slug}`}>{p.name}</Link>
        </h3>
        {p.meta ? <p className="mcard-meta">{p.meta}</p> : null}
        <div className="mcard-price">
          {multi ? "From " : ""}
          {formatPrice(p.price, p.currency)}
        </div>
        {p.match ? (
          <div className="mcard-match">
            <b>{p.conf === "Medium" ? `Possible match: ${p.match}` : p.match}</b>
          </div>
        ) : null}
        <div className="mcard-acts">
          {multi ? (
            <Link className="atc compact mcard-primary" href={`/product/${p.slug}`}>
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
                category: "medical",
              }}
              variant="compact"
              className="mcard-primary"
            />
          )}
          <Link className="mcard-ghost" href={`/product/${p.slug}`}>
            Details
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2} />
          </Link>
          <Link className="mcard-ghost rose" href="/size-guide" aria-label="Find my fit">
            <HugeiconsIcon icon={RulerIcon} size={15} strokeWidth={1.7} />
            Fit
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function MedicalShop({ products }: { products: CatalogProduct[] }) {
  const [active, setActive] = useState("All");
  const chips = FILTERS.filter((c) => c === "All" || products.some((p) => matchChip(p, c)));
  const filtered = active === "All" ? products : products.filter((p) => matchChip(p, active));

  return (
    <div className="wrap mx-shop" id="med-shop">
      <div className="mx-shop-head">
        <div>
          <h2>Comfort-first pieces, chosen with you.</h2>
          <p>Fitted to you in the Frisco or Oakville studio, or on a private video call.</p>
        </div>
        <Link className="mx-shop-link" href="/booking?medical=1">
          Not sure which? Book a private fitting
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
        </Link>
      </div>

      {products.length > 0 ? (
        <div className="mx-chips">
          {chips.map((c) => (
            <button key={c} type="button" className={`mx-chip${c === active ? " on" : ""}`} onClick={() => setActive(c)} aria-pressed={c === active}>
              {c}
            </button>
          ))}
        </div>
      ) : null}

      {products.length > 0 ? (
        filtered.length > 0 ? (
          <div className="mx-grid">
            {filtered.map((p, i) => (
              <MedCard p={p} index={i} key={p.slug} />
            ))}
          </div>
        ) : (
          <p className="fx-noresults">No pieces match “{active}” yet. <button type="button" className="fx-chip-link" onClick={() => setActive("All")}>Show all</button></p>
        )
      ) : (
        <div className="mx-empty">
          <h3>Medical pieces are being curated.</h3>
          <p>
            We&apos;re preparing a dedicated selection for hair-loss and medical clients. In the
            meantime, book a private consultation and we&apos;ll match you personally — with your
            comfort, scalp sensitivity and budget in mind.
          </p>
          <Link className="mx-empty-cta" href="/booking?medical=1">
            Book a private consultation
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
          </Link>
        </div>
      )}
    </div>
  );
}
