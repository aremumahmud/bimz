import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  CreditCardIcon,
  CustomerSupportIcon,
  LinkSquare02Icon,
  Location01Icon,
  PackageIcon,
  TruckDeliveryIcon,
} from "@hugeicons/core-free-icons";
import V5Frame from "@/components/v5/V5Frame";
import { formatPrice } from "@/lib/format";
import type { OrderDetail } from "@/lib/orderDetail";

/* The order detail layout (data comes from lib/orderDetail.ts via page.tsx). */
export default function OrderView({ order }: { order: OrderDetail }) {
  const money = (n: number) => formatPrice(n, order.currency);
  const placed = order.placedAt ? new Date(order.placedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <V5Frame>
      <div className="v5wrap v5-section v5-ord">
        <Link className="v5ul v5-gd-back" href="/profile?tab=orders">
          <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} /> All orders
        </Link>

        <header className="v5-ord-head">
          <div>
            <span className="v5-eyebrow v5-muted">Order {order.name}</span>
            <h1>{order.cancelled ? "This order was cancelled" : order.steps.find((s) => s.current)?.label ?? "Order placed"}</h1>
            <p className="v5-muted v5tnum">
              {[placed && `Placed ${placed}`, `${itemCount} ${itemCount === 1 ? "piece" : "pieces"}`, money(order.total)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className={`v5-dpill${order.payment === "paid" ? " ok" : order.cancelled ? " warn" : ""}`}>{order.cancelled ? "cancelled" : order.payment || "pending"}</span>
        </header>

        {!order.cancelled ? (
          <ol className="v5-ord-steps" aria-label="Order progress">
            {order.steps.map((s) => (
              <li key={s.key} className={`${s.done ? "done" : ""}${s.current ? " current" : ""}`} aria-current={s.current ? "step" : undefined}>
                <span className="v5-ord-dot" aria-hidden="true">{s.done ? <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={2} /> : null}</span>
                <b>{s.label}</b>
                {s.current && s.note ? <small>{s.note}</small> : null}
              </li>
            ))}
          </ol>
        ) : null}

        <div className="v5-ord-grid">
          <section className="v5-dcard">
            <span className="v5-eyebrow v5-muted">Your pieces</span>
            <ul className="v5-ord-items">
              {order.items.map((it, i) => (
                <li key={i}>
                  <span className="v5-ord-thumb">
                    {it.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.image} alt="" />
                    ) : (
                      <HugeiconsIcon icon={PackageIcon} size={18} strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="v5-ord-item-tx">
                    {it.href ? <Link className="v5ul" href={it.href}><b>{it.title}</b></Link> : <b>{it.title}</b>}
                    <small>{[it.variant, it.quantity > 1 ? `Qty ${it.quantity}` : null].filter(Boolean).join(" · ") || " "}</small>
                  </span>
                  <span className="v5tnum">{money(it.price * it.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="v5-ord-sum v5tnum">
              <dt>Subtotal</dt><dd>{money(order.subtotal)}</dd>
              {order.discounts > 0 ? (<><dt>Discount</dt><dd>−{money(order.discounts)}</dd></>) : null}
              <dt>Shipping{order.shippingMethod ? ` · ${order.shippingMethod}` : ""}</dt><dd>{order.shipping > 0 ? money(order.shipping) : "Free"}</dd>
              {order.tax > 0 ? (<><dt>Tax</dt><dd>{money(order.tax)}</dd></>) : null}
              <dt className="tot">Total</dt><dd className="tot">{money(order.total)}</dd>
            </dl>
          </section>

          <div className="v5-ord-side">
            <section className="v5-dcard">
              <span className="v5-eyebrow v5-muted"><HugeiconsIcon icon={TruckDeliveryIcon} size={14} strokeWidth={1.8} /> Delivery</span>
              {order.tracking.length ? (
                <ul className="v5-ord-track">
                  {order.tracking.map((t, i) => (
                    <li key={i}>
                      <span><b>{t.label}</b>{t.number ? <small className="v5tnum">{t.number}</small> : null}</span>
                      {t.url ? <a className="v5btn v5btn-ink v5-dbtn" href={t.url} target="_blank" rel="noopener noreferrer">Track</a> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="v5-muted">Tracking appears here as soon as your order ships.</p>
              )}
              {order.address.length ? (
                <p className="v5-ord-addr">
                  <HugeiconsIcon icon={Location01Icon} size={16} strokeWidth={1.7} />
                  <span>{order.address.map((l, i) => <span key={i}>{l}</span>)}</span>
                </p>
              ) : null}
            </section>

            <section className="v5-dcard">
              <span className="v5-eyebrow v5-muted"><HugeiconsIcon icon={CustomerSupportIcon} size={14} strokeWidth={1.8} /> Need help?</span>
              <p className="v5-muted">Questions about this order, fit or care? Call or text +1 (832) 359-9658 or email hello@bimzhair.com, and mention {order.name}.</p>
              <div className="v5-ord-actions">
                <Link className="v5btn v5btn-ghost v5-dbtn" href="/booking?purpose=aftercare">
                  <HugeiconsIcon icon={Calendar03Icon} size={16} strokeWidth={1.8} /> Book an aftercare visit
                </Link>
                {order.statusPageUrl ? (
                  <a className="v5btn v5btn-ghost v5-dbtn" href={order.statusPageUrl} target="_blank" rel="noopener noreferrer">
                    <HugeiconsIcon icon={CreditCardIcon} size={16} strokeWidth={1.8} /> Receipt <HugeiconsIcon icon={LinkSquare02Icon} size={14} strokeWidth={1.8} />
                  </a>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </div>
    </V5Frame>
  );
}
