"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon, Cancel01Icon, ArrowUpRight01Icon, Camera01Icon } from "@hugeicons/core-free-icons";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog";
import { buildIndex, search, EMPTY_STATE } from "@/lib/shopSearch";

type SearchProduct = {
  slug: string;
  category: string;
  name: string;
  price: number | null;
  currency: string;
  length?: string;
  meta?: string;
  image?: string | null;
  tags?: string[];
  productType?: string | null;
  options?: { name: string; values: string[] }[];
  availableForSale?: boolean;
};

/** Index entries → the CatalogProduct shape the shared search engine reads. */
const toCatalog = (p: SearchProduct): CatalogProduct => ({
  slug: p.slug,
  category: p.category === "medical" ? "medical" : "fashion",
  name: p.name,
  price: p.price,
  currency: (p.currency as CatalogProduct["currency"]) || "USD",
  priceNote: "",
  length: p.length,
  meta: p.meta,
  images: p.image ? [p.image] : [],
  tags: p.tags,
  productType: p.productType ?? undefined,
  options: p.options,
  availableForSale: p.availableForSale,
});

const PAGES = [
  { title: "Fashion & Everyday Hair", sub: "Shop fashion wigs", href: "/fashion", kw: "fashion everyday shop wigs" },
  { title: "Medical & Hair-Loss Support", sub: "Medical wigs, toppers & accessories", href: "/medical", kw: "medical alopecia chemo hair loss wigs cranial toppers topper accessories wig cap grip" },
  { title: "Hair Toppers", sub: "Lift, volume & crown coverage", href: "/toppers", kw: "toppers topper volume crown thinning coverage base" },
  { title: "Accessories", sub: "Wig caps, grips & care", href: "/accessories", kw: "accessories wig cap grip band care" },
  { title: "Find My Hair", sub: "One-minute guide", href: "/guide", kw: "guide quiz find help recommend" },
  { title: "Custom Wig Builder", sub: "Build your own", href: "/builder", kw: "custom build builder your own" },
  { title: "Wig Rental", sub: "Rent for an occasion", href: "/rental", kw: "rental rent occasion wedding" },
  { title: "Consultations", sub: "Book in-person or virtual", href: "/consult", kw: "consult consultation book appointment fitting virtual studio" },
  { title: "Size & Measuring Guide", sub: "Find your cap size", href: "/size-guide", kw: "size measuring cap fit guide" },
];

export default function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [index, setIndex] = useState<SearchProduct[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load the product index once (on first open) from the Shopify-backed API.
  useEffect(() => {
    if (!open || index.length > 0) return;
    let alive = true;
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => {
        if (alive && Array.isArray(d.products)) setIndex(d.products);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, index.length]);

  useEffect(() => {
    if (open) {
      setQ("");
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      document.body.style.overflow = "hidden";
      return () => {
        clearTimeout(t);
        document.body.style.overflow = "";
      };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const query = q.trim().toLowerCase();
  // Same engine as the shop pages: synonyms ("red" → auburn), typos ("blnde"),
  // inch sizes ("22 inch"), prices ("under 1000"), ranked by relevance.
  const engine = useMemo(() => buildIndex(index.map(toCatalog)), [index]);
  const bySlug = useMemo(() => new Map(index.map((p) => [p.slug, p])), [index]);
  const { products, allHits, topCategory } = useMemo(() => {
    if (!query) return { products: [] as SearchProduct[], allHits: 0, topCategory: "fashion" };
    const hits = search(engine, { ...EMPTY_STATE, q: query }).items;
    const med = hits.filter((h) => h.category === "medical").length;
    return {
      products: hits.slice(0, 8).map((h) => bySlug.get(h.slug)!).filter(Boolean),
      allHits: hits.length,
      topCategory: med > hits.length - med ? "medical" : "fashion",
    };
  }, [query, engine, bySlug]);

  const pages = useMemo(() => {
    if (!query) return PAGES.slice(0, 4);
    return PAGES.filter((p) => `${p.title} ${p.sub} ${p.kw}`.toLowerCase().includes(query)).slice(0, 5);
  }, [query]);

  if (!open) return null;

  const hasResults = products.length > 0 || pages.length > 0;

  return (
    <div className="srch" role="dialog" aria-modal="true" aria-label="Search">
      <button className="srch-veil" aria-label="Close search" onClick={onClose} />
      <div className="srch-panel">
        <div className="srch-bar">
          <HugeiconsIcon icon={Search01Icon} size={22} strokeWidth={1.7} />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search wigs, toppers, medical pieces…"
            autoComplete="off"
          />
          <button className="srch-close" onClick={onClose} aria-label="Close">
            <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={1.8} />
          </button>
        </div>

        <div className="srch-results">
          {!query ? (
            <div className="srch-group-label">Popular</div>
          ) : null}

          {pages.length > 0 ? (
            <>
              {query ? <div className="srch-group-label">Pages</div> : null}
              <div className="srch-pages">
                {pages.map((p) => (
                  <Link key={p.href} href={p.href} className="srch-page" onClick={onClose}>
                    <span className="srch-page-tx">
                      <b>{p.title}</b>
                      <span>{p.sub}</span>
                    </span>
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
                  </Link>
                ))}
              </div>
            </>
          ) : null}

          {products.length > 0 ? (
            <>
              <div className="srch-group-label">Products</div>
              <div className="srch-prods">
                {products.map((p) => (
                  <Link key={p.slug} href={`/product/${p.slug}`} className="srch-prod" onClick={onClose}>
                    <span className="srch-prod-thumb">
                      {p.image ? (
                        <img src={p.image} alt="" />
                      ) : (
                        <HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={1.4} />
                      )}
                    </span>
                    <span className="srch-prod-tx">
                      <b>{p.name}</b>
                      <span>
                        {[p.category === "medical" ? "Medical wig" : p.length, p.meta].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="srch-prod-price">{formatPrice(p.price, p.currency)}</span>
                  </Link>
                ))}
              </div>
              <Link
                href={`/${topCategory}?q=${encodeURIComponent(q.trim())}`}
                onClick={onClose}
                className="srch-empty-link"
                style={{ display: "inline-flex", marginTop: 12 }}
              >
                {allHits > products.length ? `See all ${allHits} results in the shop` : "Open in the shop"} →
              </Link>
            </>
          ) : null}

          {query && !hasResults ? (
            <div className="srch-empty">
              <p>
                No matches for &ldquo;{q}&rdquo;.
              </p>
              <div className="srch-empty-cta">
                <Link href="/fashion" onClick={onClose} className="srch-empty-link">Browse all hair</Link>
                <Link href="/guide" onClick={onClose} className="srch-empty-link">Find my hair</Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
