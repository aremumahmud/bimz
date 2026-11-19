"use client";

import { useEffect, useState } from "react";
import type { CatalogProduct } from "@/lib/catalog";
import { matchChip } from "@/lib/shopFilter";
import ShopByLength from "./ShopByLength";
import ProductCard from "./ProductCard";

const CATEGORIES = [
  "All", "Short", "Mid", "Long", "Extra long", "Toppers",
  "Straight", "Wavy", "Curly", "Fringe",
  "Blonde", "Brown", "Black", "Highlights",
];

export default function FashionShop({ products }: { products: CatalogProduct[] }) {
  const [active, setActive] = useState("All");

  // Deep-link support: /fashion?c=Toppers pre-selects that chip, so the "Toppers"
  // (and any other) nav/footer links land on the filtered view instead of the full
  // catalogue. Read on the client to keep the page statically renderable.
  useEffect(() => {
    try {
      const c = new URLSearchParams(window.location.search).get("c");
      if (c && CATEGORIES.includes(c)) setActive(c);
    } catch { /* no-op */ }
  }, []);

  // Only show a chip if something actually matches it — a dead filter is worse
  // than no filter. "All" always shows.
  const chips = CATEGORIES.filter((c) => c === "All" || products.some((p) => matchChip(p, c)));
  const filtered = active === "All" ? products : products.filter((p) => matchChip(p, active));

  return (
    <>
      <div className="wrap">
        <div className="fx-chips">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              className={`fx-chip${c === active ? " on" : ""}`}
              onClick={() => setActive(c)}
              aria-pressed={c === active}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {active === "All" ? (
        <ShopByLength products={products} />
      ) : (
        <div className="wrap fx-shop" id="fash-shop">
          <section className="fx-group">
            <div className="fx-group-head">
              <h2>{active}</h2>
              <span>{filtered.length} piece{filtered.length === 1 ? "" : "s"}</span>
            </div>
            {filtered.length > 0 ? (
              <div className="fx-grid">
                {filtered.map((p) => <ProductCard p={p} key={p.slug} />)}
              </div>
            ) : (
              <p className="fx-noresults">No pieces match “{active}” yet. <button type="button" className="fx-chip-link" onClick={() => setActive("All")}>Show all</button></p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
