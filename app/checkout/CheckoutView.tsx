"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ShieldIcon,
  Camera01Icon,
  ArrowRight02Icon,
  Tick02Icon,
  LockPasswordIcon,
} from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";
import { titleCase } from "@/lib/titleCase";

/* Checkout review — v5 canvas design. Logic unchanged: only priced Shopify
   variants are sent to /api/checkout, which returns a Shopify hosted-checkout
   URL; payment, shipping and taxes are collected there (we never see card
   details). Consultation-priced pieces are flagged and routed to booking. */

const STEPS = ["Bag", "Review", "Secure payment"];

export default function CheckoutView() {
  const { items, count, ready } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only Shopify variants can be checked out; consultation-priced items can't.
  const checkoutable = items.filter((i) => i.merchandiseId && i.price != null);
  const cartCurrency = items.find((i) => i.currency)?.currency || "USD";
  const consultOnly = items.filter((i) => !i.merchandiseId || i.price == null);
  const total = subtotalOf(checkoutable);

  const onCheckout = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: checkoutable.map((i) => ({ merchandiseId: i.merchandiseId, quantity: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.checkoutUrl) throw new Error(data.error || "Could not start checkout.");
      window.location.href = data.checkoutUrl; // hand off to Shopify hosted checkout
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setLoading(false);
    }
  };

  const empty = ready && count === 0;

  return (
    <section className="view v5page">
      <section className="v5hero v5hero-solid">
        <Masthead />
        <div className="v5-bannerband">
        <picture>
          <source media="(max-width: 760px)" srcSet="/images/banners/checkout-mobile.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="v5-banner-img" src="/images/banners/checkout.webp" alt="" aria-hidden="true" fetchPriority="high" />
        </picture>
        <div className="v5wrap v5-shophero">
          <div className="v5-shophero-copy">
            {/* Breadcrumb + eyebrow removed from the banner (kept for easy restore)
            <nav aria-label="Breadcrumb" className="v5-crumb">
              <Link className="v5ul v5-inline-icon" href="/cart">
                <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} /> Back to bag
              </Link>
            </nav>
            <span className="v5eyebrow">Checkout · Secure by Shopify</span>
            */}
            <h1 className="v5h1 v5-shophero-title">{titleCase("Almost yours.")}</h1>
            <ol className="v5-ck-steps" aria-label="Checkout progress">
              {STEPS.map((st, i) => (
                <li key={st} className={i === 0 ? "is-done" : i === 1 ? "is-on" : undefined} aria-current={i === 1 ? "step" : undefined}>
                  <span className="v5tnum">{i === 0 ? <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={2.6} /> : i + 1}</span>
                  {st}
                </li>
              ))}
            </ol>
          </div>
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
          <div className="v5-empty">
            <h2 className="v5-h2-sm">Your bag is empty.</h2>
            <p className="v5-muted">Add a piece before checking out.</p>
            <Link className="v5btn v5btn-ink" href="/shop">Shop the collection <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
          </div>
        </section>
      ) : (
        <section className="v5wrap v5-section v5-bag">
          {/* ---------- review + hand-off ---------- */}
          <div className="v5-ck-main">
            <div className="v5-ck-secure">
              <span className="v5-ck-secure-ic" aria-hidden="true">
                <HugeiconsIcon icon={ShieldIcon} size={22} strokeWidth={1.5} />
              </span>
              <div>
                <b>Secure checkout by Shopify</b>
                <p>
                  Payment, shipping and taxes are handled on Shopify&apos;s secure checkout. We never
                  see your card details. You&apos;ll confirm everything on the next screen.
                </p>
              </div>
            </div>

            {consultOnly.length > 0 ? (
              <div className="v5-ck-note">
                <p>
                  {consultOnly.length === 1 ? "One piece in" : `${consultOnly.length} pieces in`} your
                  bag {consultOnly.length === 1 ? "is" : "are"} fitted and priced at consultation, so
                  {consultOnly.length === 1 ? " it" : " they"} can&apos;t be bought online.{" "}
                  <Link className="v5ul" href="/booking?medical=1">Book a consultation</Link> for {consultOnly.length === 1 ? "it" : "those"}, or
                  continue to pay for the rest.
                </p>
              </div>
            ) : null}

            <ol className="v5-ck-next">
              <li><span className="v5tnum">01</span><div><b>Contact &amp; delivery</b><span>Enter your email and shipping address on Shopify.</span></div></li>
              <li><span className="v5tnum">02</span><div><b>Shipping &amp; taxes</b><span>Calculated for your address before you pay.</span></div></li>
              <li><span className="v5tnum">03</span><div><b>Payment</b><span>Card, Shop Pay and other options — encrypted end to end.</span></div></li>
            </ol>

            {error ? <p className="v5-bform-err" role="alert">{error}</p> : null}

            <button type="button" className="v5btn v5btn-ink v5-ck-go" onClick={onCheckout} disabled={loading || checkoutable.length === 0}>
              {loading ? (
                "Starting secure checkout…"
              ) : (
                <>
                  <HugeiconsIcon icon={LockPasswordIcon} size={18} strokeWidth={1.6} />
                  Continue to secure checkout · <span className="v5tnum">{formatPrice(total, cartCurrency)}</span>
                  <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} />
                </>
              )}
            </button>
            {checkoutable.length === 0 ? (
              <p className="v5-bag-fine">Nothing in your bag can be checked out online yet — the pieces here are consultation-priced.</p>
            ) : null}
          </div>

          {/* ---------- order summary ---------- */}
          <aside className="v5-bag-side">
            <div className="v5-bag-summary">
              <div className="v5-ck-sumhead">
                <h2>Your order</h2>
                <Link className="v5ul" href="/cart">Edit</Link>
              </div>
              <ul className="v5-ck-items">
                {items.map((it) => (
                  <li key={it.merchandiseId || it.slug}>
                    <span className="v5-ck-thumb">
                      {it.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.image} alt="" />
                      ) : (
                        <HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={1.4} />
                      )}
                      <em className="v5tnum">{it.qty}</em>
                    </span>
                    <span className="v5-ck-name">
                      {it.name}
                      {it.variantTitle ? <small>{it.variantTitle}</small> : null}
                    </span>
                    <span className="v5-ck-price v5tnum">
                      {it.price != null ? formatPrice(it.price * it.qty, it.currency) : "Consultation"}
                    </span>
                  </li>
                ))}
              </ul>
              <dl>
                <div><dt>Subtotal</dt><dd className="v5tnum">{formatPrice(total, cartCurrency)}</dd></div>
                <div><dt>Shipping &amp; taxes</dt><dd className="muted">Calculated at checkout</dd></div>
              </dl>
              <div className="v5-bag-sum-total">
                <span>Total before shipping &amp; tax</span>
                <b className="v5tnum">{formatPrice(total, cartCurrency)}</b>
              </div>
              <p className="v5-bag-fine">Prices in {cartCurrency}. Shipping and taxes are added on the next screen.</p>
            </div>
          </aside>
        </section>
      )}

      <Footer />
    </section>
  );
}

function subtotalOf(items: { price: number | null; qty: number }[]) {
  return items.reduce((n, i) => n + (i.price ?? 0) * i.qty, 0);
}
