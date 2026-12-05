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
} from "@hugeicons/core-free-icons";
import type { CatalogProduct, ProductVariant } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import AddToCart from "@/components/cart/AddToCart";
import SaveButton from "@/components/SaveButton";
import { useClient } from "@/context/ClientContext";
import { readiness } from "@/lib/formStatus";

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

export default function ProductView({ product }: { product: CatalogProduct }) {
  const hasImages = product.images.length > 0;
  const [big, setBig] = useState(hasImages ? product.images[0] : "");
  const options = product.options ?? [];
  const variants = product.variants ?? [];
  const [chosen, setChosen] = useState<Record<string, string>>(() => defaultSelection(product));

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

  return (
    <section className="view">
      <div className="wrap pdx">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp;{" "}
          <Link href={isMedical ? "/medical" : "/fashion"}>
            {isMedical ? "Medical & Hair-Loss Support" : "Fashion & Everyday Hair"}
          </Link>{" "}
          &nbsp;/&nbsp; <span>{product.name}</span>
        </div>

        <div className="pdx-grid">
          {/* Gallery */}
          <div className="pdx-gallery">
            <div className="pdx-big">
              {hasImages ? (
                <img src={big} alt={product.name} />
              ) : (
                <div className="pdx-ph">
                  <HugeiconsIcon icon={Camera01Icon} size={34} strokeWidth={1.3} />
                  <em>Photography coming soon</em>
                </div>
              )}
              {product.length ? <span className="pdx-len">{product.length}</span> : null}
            </div>
            {hasImages && product.images.length > 1 ? (
              <div className="pdx-thumbs">
                {product.images.map((src) => (
                  <button
                    type="button"
                    key={src}
                    className={src === big ? "on" : ""}
                    onClick={() => setBig(src)}
                    aria-label="View image"
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Info */}
          <div className="pdx-info">
            <div className="pdx-eyebrow" data-cat={product.category}>
              {isMedical ? "Medical & hair-loss" : product.length}
            </div>
            <h1>{product.name}</h1>

            <div className="pdx-price">
              {variants.length > 1 && !selectedVariant ? "From " : ""}
              {formatPrice(consultOnly ? null : shownPrice, product.currency)}
              {product.priceNote ? <span>· {product.priceNote}</span> : null}
            </div>

            <p className="pdx-lead">
              {isMedical
                ? "Fitted to you in the studio or on a video call, with your comfort and scalp sensitivity in mind."
                : "100% human hair, hand-finished. Try it on and get the fit dialled in at a studio or virtual fitting."}
            </p>

            <dl className="pdx-specs">
              {product.colour ? (<><dt>Colour</dt><dd>{product.colour}</dd></>) : null}
              {product.texture ? (<><dt>Texture</dt><dd>{product.texture}</dd></>) : null}
              {product.cons ? (<><dt>Construction</dt><dd>{product.cons}</dd></>) : null}
              {product.meta && !isMedical ? (<><dt>Style</dt><dd>{product.meta}</dd></>) : null}
              <dt>Hair</dt>
              <dd>100% human hair</dd>
              <dt>Length</dt>
              <dd>{product.length ?? "To confirm at fitting"}</dd>
            </dl>

            {/* Variant options (Type, Cap Size, …) */}
            {options.map((opt) => (
              <div className="pdx-caps" key={opt.name}>
                <span className="pdx-caps-label">{opt.name}</span>
                <div className="pdx-caps-row">
                  {opt.values.map((val) => {
                    // Is there any purchasable variant for this value given the rest of the selection?
                    const possible = variants.some(
                      (v) =>
                        v.selectedOptions.find((o) => o.name === opt.name)?.value === val &&
                        Object.entries(chosen).every(
                          ([k, cv]) => k === opt.name || v.selectedOptions.find((o) => o.name === k)?.value === cv,
                        ),
                    );
                    return (
                      <button
                        type="button"
                        key={val}
                        className={chosen[opt.name] === val ? "on" : ""}
                        data-unavailable={!possible ? "1" : undefined}
                        onClick={() => setChosen((c) => ({ ...c, [opt.name]: val }))}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
                {opt.name.toLowerCase().includes("cap") ? (
                  <Link href="/size-guide" className="pdx-fit-link">
                    <HugeiconsIcon icon={RulerIcon} size={14} strokeWidth={1.7} />
                    Not sure? Find my fit
                  </Link>
                ) : null}
              </div>
            ))}

            {isMedical ? (
              <div className={`pdx-gate${gate.ready ? " ready" : ""}`}>
                <HugeiconsIcon icon={gate.ready ? CheckmarkCircle02Icon : InformationCircleIcon} size={18} strokeWidth={1.7} />
                {gate.ready ? (
                  <span>Your intake and consent are in — we can prepare this piece with you at your consultation.</span>
                ) : (
                  <span>
                    Before we make a medical piece, please complete your{" "}
                    {!gate.f1 ? <Link href="/intake">intake</Link> : null}
                    {!gate.f1 && !gate.f2 ? " and " : null}
                    {!gate.f2 ? <Link href="/consent">consultation consent</Link> : null} — it only takes a few
                    minutes, and health questions stay optional.
                  </span>
                )}
              </div>
            ) : null}

            <div className="pdx-actions">
              {outOfStock ? (
                <button type="button" className="atc full pdx-atc" disabled>
                  Sold out
                </button>
              ) : (
                <AddToCart item={cartItem} variant="full" className="pdx-atc" />
              )}
              <SaveButton slug={product.slug} variant="full" className="pdx-save" />
              <Link className="pdx-secondary" href={`/booking?product=${encodeURIComponent(product.slug)}`}>
                Book a fitting
              </Link>
            </div>

            <p className="pdx-help">
              Not sure if this is the right wig or topper for you? We&apos;re happy to help!{" "}
              <Link href="/consult">Contact us</Link> for personalized shopping assistance. 💕
            </p>

            <div className="pdx-assure">
              <span>
                <HugeiconsIcon icon={ShieldIcon} size={17} strokeWidth={1.6} />
                Expert fit &amp; colour help
              </span>
              <span>
                <HugeiconsIcon icon={TruckDeliveryIcon} size={17} strokeWidth={1.6} />
                Worldwide shipping
              </span>
            </div>

            {isMedical && product.match ? (
              <div className="pdx-rec">
                <b>{product.conf === "Medium" ? `Possible match: ${product.match}` : product.match}</b>
                <span>{product.why}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
