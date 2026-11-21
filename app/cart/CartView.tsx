"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  MinusSignIcon,
  PlusSignIcon,
  ShoppingBag02Icon,
  ArrowUpRight01Icon,
  Camera01Icon,
} from "@hugeicons/core-free-icons";
import { useCart, lineKey } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";

export default function CartView() {
  const { items, subtotal, setQty, remove, count, ready } = useCart();
  // Keep the summary in the same (presentment) currency as the line items.
  const cartCurrency = items.find((i) => i.currency)?.currency || "USD";

  if (ready && items.length === 0) {
    return (
      <section className="view">
        <div className="wrap cartx">
          <div className="cartx-empty">
            <span className="cartx-empty-ic" aria-hidden="true">
              <HugeiconsIcon icon={ShoppingBag02Icon} size={30} strokeWidth={1.4} />
            </span>
            <h1>Your cart is empty</h1>
            <p>Explore the collection and add the pieces you love — or book a consultation and we&apos;ll guide you.</p>
            <div className="cartx-empty-cta">
              <Link className="pdx-atc atc full" href="/fashion">Shop the collection</Link>
              <Link className="pdx-secondary" href="/guide">Find my hair</Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="view">
      <div className="wrap cartx">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Cart
        </div>
        <h1 className="cartx-title">Your cart {count > 0 ? <span>({count})</span> : null}</h1>

        <div className="cartx-grid">
          <div className="cartx-items">
            {items.map((it) => {
              const key = lineKey(it);
              return (
              <div className="cartx-row" key={key}>
                <Link href={`/product/${it.slug}`} className="cartx-thumb">
                  {it.image ? (
                    <img src={it.image} alt={it.name} />
                  ) : (
                    <span className="cartx-ph" aria-hidden="true">
                      <HugeiconsIcon icon={Camera01Icon} size={20} strokeWidth={1.4} />
                    </span>
                  )}
                </Link>
                <div className="cartx-info">
                  <Link href={`/product/${it.slug}`} className="cartx-name">
                    {it.name}
                  </Link>
                  {it.variantTitle ? <span className="cartx-meta">{it.variantTitle}</span> : it.meta ? <span className="cartx-meta">{it.meta}</span> : null}
                  <span className="cartx-price">{formatPrice(it.price, it.currency)}</span>
                </div>
                <div className="cartx-qty">
                  <button type="button" aria-label="Decrease" onClick={() => setQty(key, it.qty - 1)}>
                    <HugeiconsIcon icon={MinusSignIcon} size={15} strokeWidth={2} />
                  </button>
                  <span>{it.qty}</span>
                  <button type="button" aria-label="Increase" onClick={() => setQty(key, it.qty + 1)}>
                    <HugeiconsIcon icon={PlusSignIcon} size={15} strokeWidth={2} />
                  </button>
                </div>
                <div className="cartx-line">
                  {it.price != null ? formatPrice(it.price * it.qty, it.currency) : "—"}
                </div>
                <button type="button" className="cartx-remove" aria-label={`Remove ${it.name}`} onClick={() => remove(key)}>
                  <HugeiconsIcon icon={Delete02Icon} size={18} strokeWidth={1.6} />
                </button>
              </div>
            );
            })}
          </div>

          <aside className="cartx-summary">
            <h2>Order summary</h2>
            <div className="cartx-line-row">
              <span>Subtotal</span>
              <b>{formatPrice(subtotal, cartCurrency)}</b>
            </div>
            <div className="cartx-line-row muted">
              <span>Shipping</span>
              <span>Calculated at checkout</span>
            </div>
            <div className="cartx-line-row muted">
              <span>Taxes</span>
              <span>Calculated at checkout</span>
            </div>
            <div className="cartx-total">
              <span>Estimated total</span>
              <b>{formatPrice(subtotal, cartCurrency)}</b>
            </div>
            <Link className="cartx-checkout" href="/checkout">
              Proceed to checkout
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
            </Link>
            <Link className="cartx-continue" href="/fashion">
              Continue shopping
            </Link>
            <p className="cartx-fineprint">
              Prices in CAD. Some medical pieces are priced and fitted at your consultation rather than
              sold online.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
