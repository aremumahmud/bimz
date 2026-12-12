"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Camera01Icon,
  RulerIcon,
  ShieldIcon,
  TruckDeliveryIcon,
  InformationCircleIcon,
  CheckmarkCircle02Icon,
  Calendar03Icon,
  CustomerSupportIcon,
  ArrowRight02Icon,
  PlayIcon,
} from "@hugeicons/core-free-icons";
import type { CatalogProduct, ProductVariant } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { deriveAttrs } from "@/lib/shopSearch";
import AddToCart from "@/components/cart/AddToCart";
import SaveButton from "@/components/SaveButton";
import { useClient } from "@/context/ClientContext";
import { readiness } from "@/lib/formStatus";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";

/* Product page — v5 canvas design. Variant selection, cart, save, booking and
   the medical intake/consent prompt behave as before. Adds the Shopify
   description, title-derived details (exact length, texture, lace, colour) and
   related pieces. Internal catalogue-matching notes are never shown. */

/** Find the variant whose selectedOptions match the chosen values. */
function matchVariant(variants: ProductVariant[], chosen: Record<string, string>): ProductVariant | undefined {
  const keys = Object.keys(chosen);
  return variants.find((v) => keys.every((k) => v.selectedOptions.find((o) => o.name === k)?.value === chosen[k]));
}

function defaultSelection(product: CatalogProduct): Record<string, string> {
  const options = product.options ?? [];
  if (!options.length) return {};
  // Seed from the first available variant, else the first variant, else first values.
  const seed = product.variants?.find((v) => v.availableForSale) ?? product.variants?.[0];
  const sel: Record<string, string> = {};
  for (const o of options) {
    sel[o.name] = seed?.selectedOptions.find((s) => s.name === o.name)?.value ?? o.values[0];
  }
  return sel;
}

export default function ProductView({ product, related = [] }: { product: CatalogProduct; related?: CatalogProduct[] }) {
  const hasImages = product.images.length > 0;
  // Gallery in Shopify's own order (photos and videos mixed); older data without
  // media falls back to photos, then videos.
  const slides = product.gallery?.length
    ? product.gallery.map((g) => (g.kind === "image" ? { kind: "image" as const, key: g.src, src: g.src } : { kind: "video" as const, key: g.video.id, video: g.video }))
    : [
        ...product.images.map((src) => ({ kind: "image" as const, key: src, src })),
        ...(product.videos ?? []).map((v) => ({ kind: "video" as const, key: v.id, video: v })),
      ];
  const firstVideoIdx = slides.findIndex((x) => x.kind === "video");
  const [bigIdx, setBigIdxRaw] = useState(0);
  // Autoplay (muted) only once the shopper asks for a video, not on page load.
  const [picked, setPicked] = useState(false);
  const setBigIdx = (i: number) => { setPicked(true); setBigIdxRaw(i); };
  const big = slides[bigIdx] ?? slides[0];
  const photoCount = slides.filter((x) => x.kind === "image").length;
  const photoNo = (i: number) => slides.slice(0, i + 1).filter((x) => x.kind === "image").length;
  const options = product.options ?? [];
  const variants = product.variants ?? [];
  const [chosen, setChosen] = useState<Record<string, string>>(() => defaultSelection(product));
  const attrs = useMemo(() => deriveAttrs(product), [product]);

  const isMedical = product.category === "medical";
  const { profile } = useClient();
  const gate = readiness(profile);

  const selectedVariant = useMemo(
    () => (options.length ? matchVariant(variants, chosen) : variants[0]),
    [options.length, variants, chosen],
  );

  // Price shown reflects the chosen variant (Type can change price); fall back to product min.
  const shownPrice = selectedVariant ? selectedVariant.price : product.price;
  const outOfStock = Boolean(selectedVariant && !selectedVariant.availableForSale);
  const consultOnly = product.price == null && variants.length === 0;
  const comboMissing = options.length > 0 && !selectedVariant;

  const cartItem = {
    slug: product.slug,
    merchandiseId: selectedVariant?.merchandiseId,
    variantTitle: options.length ? selectedVariant?.title : undefined,
    name: product.name,
    price: consultOnly ? null : shownPrice,
    currency: product.currency,
    image: hasImages ? product.images[0] : undefined,
    meta: product.meta,
    category: product.category,
  };

  // Details: Shopify metafields first, then what the title tells us.
  const details: { k: string; v: string }[] = [
    { k: "Hair", v: "100% human hair" },
    { k: "Length", v: attrs.inches ? `${attrs.inches}″${attrs.length[0] ? ` · ${attrs.length[0]}` : ""}` : product.length ?? "To confirm at fitting" },
    ...(product.texture ? [{ k: "Texture", v: product.texture }] : attrs.texture.length ? [{ k: "Texture", v: attrs.texture.join(" · ") }] : []),
    ...(attrs.style.length ? [{ k: "Style", v: attrs.style.join(" · ") }] : []),
    ...(product.colour ? [{ k: "Colour", v: product.colour }] : []),
    ...(attrs.lace.length ? [{ k: "Lace & base", v: attrs.lace.join(" · ") }] : []),
    ...(product.cons ? [{ k: "Construction", v: product.cons }] : []),
    ...(attrs.cap.length ? [{ k: "Cap sizes", v: attrs.cap.join(" · ") }] : []),
  ];
  const description = (product.description ?? "").trim();
  // Toppers and accessories live in the Medical shop.
  const crumbLabel = attrs.kind === "Toppers" ? "Toppers" : attrs.kind === "Accessories" ? "Accessories" : isMedical ? "Medical" : "Fashion";
  const crumbHref = attrs.kind === "Toppers" ? "/toppers" : attrs.kind === "Accessories" ? "/accessories" : isMedical ? "/medical" : "/fashion";
  // The intake/consent prompt is for made-to-fit medical wigs, not caps or toppers.
  const needsMedicalForms = isMedical && attrs.kind === "Wigs";

  return (
    <section className="view v5page v5-pd">
      <section className="v5hero v5hero-solid v5-pd-mast">
        <Masthead />
      </section>

      <div className="v5wrap v5-pd-crumbs">
        <nav aria-label="Breadcrumb" className="v5-crumb v5-crumb-light">
          <Link className="v5ul" href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link className="v5ul" href={crumbHref}>{crumbLabel}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
      </div>

      <section className="v5wrap v5-pd-grid">
        {/* ---------- gallery ---------- */}
        <div className="v5-pd-gallery">
          <div className="v5-pd-big">
            {big?.kind === "video" ? (
              <video
                key={big.key}
                className="v5-pd-video"
                controls
                playsInline
                autoPlay={picked}
                muted={picked}
                preload="metadata"
                poster={big.video.poster}
                aria-label={big.video.alt || `${product.name} — video`}
              >
                {big.video.sources.map((s) => <source key={s.url} src={s.url} type={s.type} />)}
              </video>
            ) : big ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={big.src} alt={`${product.name} — photo ${photoNo(bigIdx)} of ${photoCount}`} />
            ) : (
              <div className="v5-pd-ph">
                <HugeiconsIcon icon={Camera01Icon} size={34} strokeWidth={1.3} />
                <em>Photography coming soon</em>
              </div>
            )}
            {firstVideoIdx >= 0 && big?.kind !== "video" ? (
              <button type="button" className="v5-pd-watch" onClick={() => setBigIdx(firstVideoIdx)}>
                <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} /> Watch video
              </button>
            ) : null}
            <span className="v5-card-tags">
              {isMedical ? <span className="v5-tag v5-tag-accent">Medical</span> : null}
              {attrs.length[0] && attrs.kind !== "Accessories" ? <span className="v5-tag v5-tag-paper">{attrs.length[0]}</span> : null}
            </span>
          </div>
          {slides.length > 1 ? (
            <div className="v5-pd-thumbs" role="group" aria-label="Product photos and videos">
              {slides.map((sl, i) =>
                sl.kind === "video" ? (
                  <button type="button" key={sl.key} className="v5-pd-thumb-video" aria-pressed={i === bigIdx} onClick={() => setBigIdx(i)} aria-label="Play video">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {sl.video.poster ? <img src={sl.video.poster} alt="" /> : null}
                    <span aria-hidden="true"><HugeiconsIcon icon={PlayIcon} size={18} strokeWidth={2} /></span>
                  </button>
                ) : (
                  <button type="button" key={sl.key} aria-pressed={i === bigIdx} onClick={() => setBigIdx(i)} aria-label={`Show photo ${photoNo(i)} of ${photoCount}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sl.src} alt="" />
                  </button>
                ),
              )}
            </div>
          ) : null}
        </div>

        {/* ---------- info ---------- */}
        <div className="v5-pd-info">
          <span className="v5-eyebrow v5-muted">{attrs.kind === "Toppers" ? "Topper · Medical & hair-loss" : attrs.kind === "Accessories" ? "Accessory · Medical & hair-loss" : isMedical ? "Medical & hair-loss" : "Fashion wig"}</span>
          <h1 className="v5-pd-title">{product.name}</h1>

          <p className="v5-pd-price v5tnum">
            {consultOnly ? (
              "Priced at consultation"
            ) : (
              <>
                {variants.length > 1 && comboMissing ? <small>From </small> : null}
                {formatPrice(shownPrice, product.currency)}
                {variants.length > 1 && !comboMissing ? <small> · for the options selected</small> : null}
              </>
            )}
          </p>

          <p className="v5-pd-lead">
            {isMedical
              ? "Fitted to you in the studio or on a video call, with your comfort and scalp sensitivity in mind."
              : "100% human hair, hand-finished. Try it on and get the fit dialled in at a studio or virtual fitting."}
          </p>

          {/* Variant options (Type, Cap Size, …) */}
          {options.map((opt) => (
            <fieldset className="v5-pd-opt" key={opt.name}>
              <legend>
                {opt.name}
                <span>{chosen[opt.name]}</span>
              </legend>
              <div className="v5-pd-opt-row">
                {opt.values.map((val) => {
                  // Is there any purchasable variant for this value given the rest of the selection?
                  const possible = variants.some(
                    (v) =>
                      v.selectedOptions.find((o) => o.name === opt.name)?.value === val &&
                      Object.entries(chosen).every(([k, cv]) => k === opt.name || v.selectedOptions.find((o) => o.name === k)?.value === cv),
                  );
                  return (
                    <button
                      type="button"
                      key={val}
                      className="v5-chip v5-pd-chip"
                      aria-pressed={chosen[opt.name] === val}
                      data-unavailable={!possible ? "1" : undefined}
                      title={!possible ? "Not available with the other options chosen" : undefined}
                      onClick={() => setChosen((c) => ({ ...c, [opt.name]: val }))}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>
              {opt.name.toLowerCase().includes("cap") ? (
                <Link href="/size-guide" className="v5ul v5-pd-fit">
                  <HugeiconsIcon icon={RulerIcon} size={14} strokeWidth={1.7} /> Not sure? Find my fit
                </Link>
              ) : null}
            </fieldset>
          ))}

          {needsMedicalForms ? (
            <div className={`v5-pd-gate${gate.ready ? " ready" : ""}`}>
              <HugeiconsIcon icon={gate.ready ? CheckmarkCircle02Icon : InformationCircleIcon} size={18} strokeWidth={1.7} />
              {gate.ready ? (
                <span>Your intake and consent are in — we can prepare this piece with you at your consultation.</span>
              ) : (
                <span>
                  Before we make a medical piece, please complete your{" "}
                  {!gate.f1 ? <Link className="v5ul" href="/intake">intake</Link> : null}
                  {!gate.f1 && !gate.f2 ? " and " : null}
                  {!gate.f2 ? <Link className="v5ul" href="/consent">consultation consent</Link> : null} — it only takes a few minutes, and health
                  questions stay optional.
                </span>
              )}
            </div>
          ) : null}

          <div className="v5-pd-actions">
            {outOfStock ? (
              <button type="button" className="atc full v5-pd-atc" disabled>Sold out</button>
            ) : comboMissing ? (
              <button type="button" className="atc full v5-pd-atc" disabled>Unavailable in this combination</button>
            ) : (
              <AddToCart item={cartItem} variant="full" className="v5-pd-atc" />
            )}
            <SaveButton slug={product.slug} variant="icon" className="v5-pd-save" />
          </div>
          <Link className="v5-pd-book" href={`/booking?product=${encodeURIComponent(product.slug)}`}>
            <HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.6} />
            <span>
              <b>Book a fitting for this piece</b>
              <small>In the Frisco or Oakville studio, or by video — free and unhurried.</small>
            </span>
            <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.6} />
          </Link>

          <ul className="v5-pd-assure">
            <li><HugeiconsIcon icon={RulerIcon} size={17} strokeWidth={1.6} /><span><Link className="v5ul" href="/size-guide">Size &amp; Fit guide</Link> — cap sizes and cap types compared</span></li>
            <li><HugeiconsIcon icon={ShieldIcon} size={17} strokeWidth={1.6} />Expert fit &amp; colour help</li>
            <li><HugeiconsIcon icon={TruckDeliveryIcon} size={17} strokeWidth={1.6} />Worldwide shipping</li>
            <li><HugeiconsIcon icon={CustomerSupportIcon} size={17} strokeWidth={1.6} /><span>Questions? <Link className="v5ul" href="/consult">Personal shopping help</Link></span></li>
          </ul>

          <dl className="v5-pd-details">
            {details.map((d) => (
              <div key={d.k}><dt>{d.k}</dt><dd>{d.v}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      {description ? (
        <section className="v5-band v5-band-paper2">
          <div className="v5wrap v5-section v5-pd-about">
            <div className="v5-stack-18">
              <span className="v5-eyebrow v5-muted">About this piece</span>
              <h2 className="v5-h2-sm">The details.</h2>
            </div>
            <div className="v5-pd-desc">
              {description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="v5wrap v5-section v5-stack-40">
          <div className="v5-rowhead">
            <div className="v5-stack-18">
              <span className="v5-eyebrow v5-muted">You may also like</span>
              <h2 className="v5-h2-sm">Pieces like this one.</h2>
            </div>
            <Link href={crumbHref} className="v5ul v5-textlink v5-inline-icon">
              Shop all {crumbLabel.toLowerCase()} <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
            </Link>
          </div>
          <div className="v5-products">
            {related.map((p) => (
              <div key={p.slug} className="v5-product">
                <Link href={`/product/${p.slug}`} className="v5-tile v5-product-pic">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="v5-lift" src={p.images[0]} alt={p.name} loading="lazy" />
                </Link>
                <div className="v5-product-meta">
                  <div>
                    <span className="v5-product-kicker">{p.category === "medical" ? "Medical" : "Fashion"}</span>
                    <Link href={`/product/${p.slug}`} className="v5-product-name">{p.name}</Link>
                    {p.length ? <span className="v5-product-sub">{p.length}</span> : null}
                  </div>
                  <span className="v5-product-price v5tnum">{formatPrice(p.price, p.currency)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Footer />
    </section>
  );
}
