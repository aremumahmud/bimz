"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MinusSignIcon,
  Delete02Icon,
  PlusSignIcon,
  ShoppingBag02Icon,
  ArrowRight02Icon,
  Camera01Icon,
  ShieldIcon,
  CustomerSupportIcon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
import { useCart, lineKey } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { titleCase } from "@/lib/titleCase";

/* Cart — v5 canvas "Your bag" design. Cart logic is unchanged (CartContext);
   ready-to-ship pieces continue to Shopify checkout, consultation-priced
   pieces are flagged and routed to booking. */

export default function CartView() {
  const { items, subtotal, setQty, remove, count, ready } = useCart();
  // Keep the summary in the same (presentment) currency as the line items.
  const cartCurrency = items.find((i) => i.currency)?.currency || "USD";
  const consultOnly = items.filter((i) => i.price == null);
  const empty = ready && items.length === 0;

  return (
    <section className="view v5page">
      <section className="v5hero v5hero-solid">
        <Masthead />
        <div className="v5-bannerband">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/banners/cart-mobile.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="v5-banner-img" src="/images/banners/cart.webp" alt="" aria-hidden="true" fetchPriority="high" />
        </picture>
        <div className="v5wrap v5-shophero">
          <div className="v5-shophero-copy">
            {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
            <nav aria-label="Breadcrumb" className="v5-crumb">
              <Link className="v5ul" href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Bag</span>
            </nav>
            <span className="v5eyebrow">The Bag</span>
            */}
            <h1 className="v5h1 v5-shophero-title">{titleCase("Your bag.")}</h1>
          </div>
          {ready && !empty ? (
            <div className="v5-shophero-count">
              <span className="v5tnum">{String(count).padStart(2, "0")}</span>
              <span>{count === 1 ? "piece" : "pieces"}</span>
            </div>
          ) : null}
        </div>
        </div>
      </section>

      {!ready ? (
        // Bag lives in localStorage: don't flash "0 pieces · $0" before it's read.
        <section className="v5wrap v5-section" aria-busy="true">
          <p className="v5-bag-loading">Loading your bag…</p>
        </section>
      ) : empty ? (
        <section className="v5wrap v5-section">
          <div className="v5-empty v5-bag-empty">
            <HugeiconsIcon icon={ShoppingBag02Icon} size={34} strokeWidth={1.3} />
            <h2 className="v5-h2-sm">Your bag is empty.</h2>
            <p className="v5-muted">
              Explore the collection and add the pieces you love — or book a consultation and we&apos;ll
              guide you.
            </p>
            <div className="v5-actions">
              <Link className="v5btn v5btn-ink" href="/shop">Shop the collection <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
              <Link className="v5ul v5-textlink" href="/guide">Find my hair</Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="v5wrap v5-section v5-bag">
          {/* ---------- lines ---------- */}
          <div className="v5-bag-lines">
            <div className="v5-bag-head">
              <span>Item</span>
              <span>{count} {count === 1 ? "piece" : "pieces"}</span>
            </div>
            {items.map((it) => {
              const key = lineKey(it);
              const href = `/product/${it.slug}`;
              return (
                <article className="v5-bag-line" key={key}>
                  <Link href={href} className="v5-bag-thumb" tabIndex={-1} aria-hidden="true">
                    {it.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.image} alt="" />
                    ) : (
                      <HugeiconsIcon icon={Camera01Icon} size={22} strokeWidth={1.4} />
                    )}
                  </Link>
                  <div className="v5-bag-info">
                    <div className="v5-bag-top">
                      <div>
                        <span className="v5-product-kicker">{it.category === "medical" ? "Medical" : "Fashion"}</span>
                        <Link href={href} className="v5-bag-name">{it.name}</Link>
                        {it.variantTitle ? <span className="v5-bag-meta">{it.variantTitle}</span> : it.meta ? <span className="v5-bag-meta">{it.meta}</span> : null}
                      </div>
                      <span className="v5-bag-total v5tnum">
                        {it.price != null ? formatPrice(it.price * it.qty, it.currency) : "Priced at consultation"}
                      </span>
                    </div>
                    <div className="v5-bag-acts">
                      <div className="v5-qty" role="group" aria-label={`Quantity for ${it.name}`}>
                        <button type="button" aria-label="Decrease quantity" onClick={() => setQty(key, it.qty - 1)}>
                          <HugeiconsIcon icon={MinusSignIcon} size={15} strokeWidth={2} />
                        </button>
                        <span className="v5tnum" aria-live="polite">{it.qty}</span>
                        <button type="button" aria-label="Increase quantity" onClick={() => setQty(key, it.qty + 1)}>
                          <HugeiconsIcon icon={PlusSignIcon} size={15} strokeWidth={2} />
                        </button>
                      </div>
                      {it.price != null && it.qty > 1 ? (
                        <span className="v5-bag-each v5tnum">{formatPrice(it.price, it.currency)} each</span>
                      ) : null}
                      <button type="button" className="v5-bag-remove" onClick={() => remove(key)} aria-label={`Remove ${it.name} from your bag`} title="Remove">
                        <HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            <ul className="v5-bag-trust" aria-label="Shopping with Bimz">
              <li>
                <span className="v5-bag-trust-ic"><HugeiconsIcon icon={ShieldIcon} size={18} strokeWidth={1.6} /></span>
                <span>
                  <b>Secure checkout</b>
                  <small>Payment is handled safely by Shopify</small>
                </span>
              </li>
              <li>
                <Link href="/consult">
                  <span className="v5-bag-trust-ic"><HugeiconsIcon icon={Calendar03Icon} size={18} strokeWidth={1.6} /></span>
                  <span>
                    <b>Free consultation</b>
                    <small>In Frisco, Oakville or by video</small>
                  </span>
                </Link>
              </li>
              <li>
                <a href="tel:+18323599658">
                  <span className="v5-bag-trust-ic"><HugeiconsIcon icon={CustomerSupportIcon} size={18} strokeWidth={1.6} /></span>
                  <span>
                    <b>Questions?</b>
                    <small className="v5tnum">Call or text +1 (832) 359-9658</small>
                  </span>
                </a>
              </li>
            </ul>
          </div>

          {/* ---------- summary ---------- */}
          <aside className="v5-bag-side">
            <div className="v5-bag-summary">
              <h2>Order summary</h2>
              <dl>
                <div><dt>Subtotal</dt><dd className="v5tnum">{formatPrice(subtotal, cartCurrency)}</dd></div>
                <div><dt>Shipping</dt><dd className="muted">Calculated at checkout</dd></div>
                <div><dt>Taxes</dt><dd className="muted">Calculated at checkout</dd></div>
              </dl>
              <div className="v5-bag-sum-total">
                <span>Estimated total</span>
                <b className="v5tnum">{formatPrice(subtotal, cartCurrency)}</b>
              </div>
              {consultOnly.length > 0 ? (
                <p className="v5-bag-note">
                  {consultOnly.length === 1 ? "One piece is" : `${consultOnly.length} pieces are`} fitted and priced at
                  consultation, so {consultOnly.length === 1 ? "it isn't" : "they aren't"} charged online.{" "}
                  <Link className="v5ul" href="/booking?medical=1">Book a consultation</Link>
                </p>
              ) : null}
              <Link className="v5btn v5btn-ink v5-bag-go" href="/checkout">
                Proceed to checkout <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
              </Link>
              <Link className="v5ul v5-textlink v5-bag-continue" href="/fashion">Continue shopping</Link>
              <p className="v5-bag-fine">Prices in {cartCurrency}.</p>
            </div>
            <Link className="v5-bag-help" href="/consult">
              <HugeiconsIcon icon={CustomerSupportIcon} size={22} strokeWidth={1.5} />
              <span>
                <b>Not sure it&apos;s the one?</b>
                <span>Book a free fitting before you buy →</span>
              </span>
            </Link>
          </aside>
        </section>
      )}

      <Footer />
    </section>
  );
}
