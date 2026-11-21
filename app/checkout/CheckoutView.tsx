"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ShieldIcon, Camera01Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";

export default function CheckoutView() {
  const { items, subtotal, count, ready } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only Shopify variants can be checked out; consultation-priced items can't.
  const checkoutable = items.filter((i) => i.merchandiseId && i.price != null);
  const cartCurrency = items.find((i) => i.currency)?.currency || "USD";
  const consultOnly = items.filter((i) => !i.merchandiseId || i.price == null);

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

  if (ready && count === 0) {
    return (
      <section className="view">
        <div className="wrap ckx">
          <div className="ckx-done">
            <h1>Your cart is empty</h1>
            <p>Add a piece before checking out.</p>
            <div className="ckx-done-cta">
              <Link className="pdx-atc atc full" href="/fashion">Shop the collection</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="view">
      <div className="wrap ckx">
        <div className="crumb">
          <Link href="/cart">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} /> Back to cart
          </Link>
        </div>
        <h1 className="ckx-title">Review your order</h1>

        <div className="ckx-grid">
          <div className="ckx-form">
            <div className="ckx-secure">
              <HugeiconsIcon icon={ShieldIcon} size={20} strokeWidth={1.6} />
              <div>
                <b>Secure checkout by Shopify</b>
                <p>
                  Payment, shipping and taxes are handled on Shopify&apos;s secure checkout. We never
                  see your card details. You&apos;ll confirm everything on the next screen.
                </p>
              </div>
            </div>

            {consultOnly.length > 0 ? (
              <div className="ckx-consult-note">
                <p>
                  {consultOnly.length === 1 ? "One piece in" : `${consultOnly.length} pieces in`} your
                  cart {consultOnly.length === 1 ? "is" : "are"} fitted and priced at consultation, so
                  {consultOnly.length === 1 ? " it" : " they"} can&apos;t be bought online.{" "}
                  <Link href="/booking?medical=1">Book a consultation</Link> for those, or continue to
                  pay for the rest.
                </p>
              </div>
            ) : null}

            {error ? <div className="ckx-error">{error}</div> : null}

            <button
              type="button"
              className="ckx-place"
              onClick={onCheckout}
              disabled={loading || checkoutable.length === 0}
            >
              {loading ? "Starting secure checkout…" : (
                <>
                  Continue to secure checkout · {formatPrice(subtotalOf(checkoutable), cartCurrency)}
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
                </>
              )}
            </button>
            {checkoutable.length === 0 ? (
              <p className="ckx-fineprint">
                Nothing in your cart can be checked out online yet — the pieces here are consultation-priced.
              </p>
            ) : null}
          </div>

          <aside className="ckx-summary">
            <h2>Your order ({count})</h2>
            <div className="ckx-items">
              {items.map((it) => (
                <div className="ckx-item" key={it.merchandiseId || it.slug}>
                  <span className="ckx-item-thumb">
                    {it.image ? (
                      <img src={it.image} alt="" />
                    ) : (
                      <HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={1.4} />
                    )}
                    <em>{it.qty}</em>
                  </span>
                  <span className="ckx-item-name">
                    {it.name}
                    {it.variantTitle ? <small>{it.variantTitle}</small> : null}
                  </span>
                  <span className="ckx-item-price">
                    {it.price != null ? formatPrice(it.price * it.qty, it.currency) : "Consultation"}
                  </span>
                </div>
              ))}
            </div>
            <div className="cartx-line-row">
              <span>Subtotal</span>
              <b>{formatPrice(subtotalOf(checkoutable), cartCurrency)}</b>
            </div>
            <div className="cartx-line-row muted">
              <span>Shipping &amp; taxes</span>
              <span>Calculated at checkout</span>
            </div>
            <div className="cartx-total">
              <span>Total</span>
              <b>{formatPrice(subtotalOf(checkoutable), cartCurrency)}</b>
            </div>
            <p className="cartx-fineprint">Prices in CAD.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}

function subtotalOf(items: { price: number | null; qty: number }[]) {
  return items.reduce((n, i) => n + (i.price ?? 0) * i.qty, 0);
}
