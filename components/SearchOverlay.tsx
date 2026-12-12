"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon, Cancel01Icon, ArrowRight02Icon, ArrowUpRight01Icon, Camera01Icon } from "@hugeicons/core-free-icons";
import { formatPrice } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog";
import { buildIndex, search, deriveAttrs, EMPTY_STATE } from "@/lib/shopSearch";

/* Site search (v5): a full-width sheet that drops from the top.
   Empty: collection tiles, popular searches, helpful pages.
   Typing: product grid (same engine as the shop pages — synonyms, typos,
   inches, prices), matching pages, and "See all" into the right collection. */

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

/** Ask Shopify's CDN for a 600px copy (the originals are ~2–3 MB). */
const thumb = (src: string) =>
  src.includes("cdn.shopify.com") && !/[?&]width=/.test(src) ? `${src}${src.includes("?") ? "&" : "?"}width=600` : src;

const COLLECTIONS = [
  { title: "Medical Wigs", href: "/medical", img: "/images/banners/medical.webp" },
  { title: "Toppers", href: "/toppers", img: "/images/banners/toppers.webp" },
  { title: "Fashion Wigs", href: "/fashion", img: "/images/banners/fashion.webp" },
  { title: "Accessories", href: "/accessories", img: "/images/banners/accessories.webp" },
];

const POPULAR = ["Blonde", "Body wave", "Bob", "Curly", "Honey highlights", "22 inch", "Topper", "Under $1,000"];

const PAGES = [
  { title: "Find My Hair", sub: "The one-minute guide", href: "/guide", kw: "guide quiz find help recommend not sure start" },
  { title: "Custom Wig", sub: "Design yours, request an estimate", href: "/builder", kw: "custom build builder your own design estimate quote" },
  { title: "Book a Consultation", sub: "Frisco, Oakville or virtual", href: "/consult", kw: "consult consultation book appointment fitting virtual studio oakville" },
  { title: "Medical & Hair Loss Support", sub: "Guidance, fitting & Medicaid", href: "/medical-support", kw: "medical support alopecia chemo chemotherapy hair loss thinning medicaid" },
  { title: "Size & Fit", sub: "Measure your head, compare caps", href: "/size-guide", kw: "size measuring cap fit guide lace front full lace mono" },
  { title: "Insurance & Medicaid", sub: "What's covered and how", href: "/policies/insurance-guide", kw: "insurance medicaid billing cranial prosthesis fsa hsa coverage" },
  { title: "All collections", sub: "Every collection in one place", href: "/shop", kw: "shop all collections everything browse" },
  { title: "The Bimz Story", sub: "Who we are", href: "/our-story", kw: "story about bimpe founder oakville frisco" },
  { title: "Wig Rental", sub: "Rent for an occasion", href: "/rental", kw: "rental rent occasion wedding event" },
  { title: "FAQs", sub: "Answers to common questions", href: "/faq", kw: "faq questions help shipping returns care" },
];
const HELPFUL = PAGES.slice(0, 5);

/** Where "See all" should go: the collection most of the hits belong to. */
function collectionFor(hits: CatalogProduct[]): string {
  const count: Record<string, number> = { "/medical": 0, "/fashion": 0, "/toppers": 0, "/accessories": 0 };
  for (const h of hits) {
    const kind = deriveAttrs(h).kind;
    const k = kind === "Toppers" ? "/toppers" : kind === "Accessories" ? "/accessories" : h.category === "medical" ? "/medical" : "/fashion";
    count[k]++;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
}

export default function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [index, setIndex] = useState<SearchProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load the product index once (on first open) from the Shopify-backed API.
  useEffect(() => {
    if (!open || index.length > 0) return;
    let alive = true;
    setLoading(true);
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => {
        if (alive && Array.isArray(d.products)) setIndex(d.products);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, index.length]);

  useEffect(() => {
    if (!open) return;
    setQ("");
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const query = q.trim().toLowerCase();
  const engine = useMemo(() => buildIndex(index.map(toCatalog)), [index]);
  const bySlug = useMemo(() => new Map(index.map((p) => [p.slug, p])), [index]);
  const { products, allHits, seeAll } = useMemo(() => {
    if (!query) return { products: [] as SearchProduct[], allHits: 0, seeAll: "/shop" };
    const hits = search(engine, { ...EMPTY_STATE, q: query }).items;
    return {
      products: hits.slice(0, 8).map((h) => bySlug.get(h.slug)!).filter(Boolean),
      allHits: hits.length,
      seeAll: `${collectionFor(hits)}?q=${encodeURIComponent(q.trim())}`,
    };
  }, [query, q, engine, bySlug]);

  const pages = useMemo(
    () => (query ? PAGES.filter((p) => `${p.title} ${p.sub} ${p.kw}`.toLowerCase().includes(query)).slice(0, 5) : []),
    [query],
  );

  if (!open) return null;

  const pick = (term: string) => {
    setQ(term);
    inputRef.current?.focus();
  };

  return (
    <div className="v5s" role="dialog" aria-modal="true" aria-label="Search Bimz Hair">
      <button className="v5s-veil" aria-label="Close search" onClick={onClose} tabIndex={-1} />
      <div className="v5s-sheet">
        <form
          className="v5s-bar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (query && products.length) {
              onClose();
              window.location.assign(seeAll);
            }
          }}
        >
          <HugeiconsIcon icon={Search01Icon} size={26} strokeWidth={1.6} />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search wigs, toppers, colours, lengths…"
            aria-label="Search"
            autoComplete="off"
            enterKeyHint="search"
          />
          {q ? (
            <button type="button" className="v5s-clear" onClick={() => pick("")}>
              Clear
            </button>
          ) : null}
          <button type="button" className="v5s-close" onClick={onClose} aria-label="Close search">
            <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={1.8} />
          </button>
        </form>

        <div className="v5s-body">
          {!query ? (
            /* ---------- before typing ---------- */
            <div className="v5s-start">
              <section className="v5s-colls" aria-label="Shop by collection">
                <h2 className="v5s-label">Shop by collection</h2>
                <div className="v5s-coll-grid">
                  {COLLECTIONS.map((c) => (
                    <Link key={c.href} href={c.href} className="v5s-coll" onClick={onClose}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={c.img} alt="" loading="lazy" />
                      <span>
                        {c.title}
                        <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={1.8} />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
              <div className="v5s-side">
                <section aria-label="Popular searches">
                  <h2 className="v5s-label">Popular searches</h2>
                  <div className="v5s-chips">
                    {POPULAR.map((p) => (
                      <button key={p} type="button" className="v5s-chip" onClick={() => pick(p)}>
                        {p}
                      </button>
                    ))}
                  </div>
                </section>
                <section aria-label="Helpful pages">
                  <h2 className="v5s-label">Helpful pages</h2>
                  <ul className="v5s-pages">
                    {HELPFUL.map((p) => (
                      <li key={p.href}>
                        <Link href={p.href} onClick={onClose}>
                          <span>
                            <b>{p.title}</b>
                            <small>{p.sub}</small>
                          </span>
                          <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          ) : (
            /* ---------- results ---------- */
            <div className="v5s-results">
              <section className="v5s-prods-wrap" aria-label="Products" aria-live="polite">
                <div className="v5s-results-head">
                  <h2 className="v5s-label">
                    {loading && !index.length ? "Searching…" : allHits ? `${allHits} piece${allHits === 1 ? "" : "s"}` : "Products"}
                  </h2>
                  {allHits > 0 ? (
                    <Link href={seeAll} onClick={onClose} className="v5s-seeall">
                      See all results <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
                    </Link>
                  ) : null}
                </div>
                {products.length ? (
                  <div className="v5s-prods">
                    {products.map((p) => (
                      <Link key={p.slug} href={`/product/${p.slug}`} className="v5s-prod" onClick={onClose}>
                        <span className="v5s-prod-pic">
                          {p.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb(p.image)} alt="" decoding="async" />
                          ) : (
                            <HugeiconsIcon icon={Camera01Icon} size={22} strokeWidth={1.4} />
                          )}
                        </span>
                        <span className="v5s-prod-kicker">{p.category === "medical" ? "Medical" : "Fashion"}</span>
                        <b className="v5s-prod-name">{p.name}</b>
                        <span className="v5s-prod-price v5tnum">{formatPrice(p.price, p.currency)}</span>
                      </Link>
                    ))}
                  </div>
                ) : !loading || index.length ? (
                  <div className="v5s-empty">
                    <p>
                      No pieces match &ldquo;{q.trim()}&rdquo;. Try a colour, a length or a texture, or let us help you find it.
                    </p>
                    <div className="v5s-chips">
                      {POPULAR.slice(0, 5).map((p) => (
                        <button key={p} type="button" className="v5s-chip" onClick={() => pick(p)}>
                          {p}
                        </button>
                      ))}
                    </div>
                    <div className="v5s-empty-cta">
                      <Link href="/guide" onClick={onClose} className="v5s-btn">Take the one-minute guide</Link>
                      <Link href="/consult" onClick={onClose} className="v5s-btn v5s-btn-ghost">Book a consultation</Link>
                    </div>
                  </div>
                ) : null}
              </section>
              {pages.length ? (
                <aside className="v5s-side" aria-label="Pages">
                  <h2 className="v5s-label">Pages</h2>
                  <ul className="v5s-pages">
                    {pages.map((p) => (
                      <li key={p.href}>
                        <Link href={p.href} onClick={onClose}>
                          <span>
                            <b>{p.title}</b>
                            <small>{p.sub}</small>
                          </span>
                          <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </aside>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
