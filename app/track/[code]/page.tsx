import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTrackingCode, carrierTrackingUrl } from "@/lib/shipmentTracking";
import V5Frame from "@/components/v5/V5Frame";

export const dynamic = "force-dynamic";
export const metadata = { title: "Track your order — Bimz Hair", robots: { index: false, follow: false } };

/* Client tracking page for one shipment (private, signed link from the
   shipping emails). Shows only the order number, progress and parcel details. */

const STEPS = [
  { key: "approved", label: "Quality checked" },
  { key: "ready_for_dispatch", label: "Packed" },
  { key: "dispatched", label: "Dispatched" },
  { key: "in_transit", label: "In transit" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
];
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : null);

export default async function TrackPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const id = verifyTrackingCode(code);
  const db = createAdminClient();
  const { data: ship } = id
    ? await db.from("shipments").select("id, order_journey_id, carrier, tracking_number, shipping_date, estimated_delivery, delivery_status, delivered_at").eq("id", id).maybeSingle()
    : { data: null };
  const { data: j } = ship?.order_journey_id
    ? await db.from("order_journeys").select("shopify_order_name, fulfilment_status").eq("id", ship.order_journey_id).maybeSingle()
    : { data: null };

  if (!ship) {
    return (
      <V5Frame>
        <div className="wrap prep-wrap">
          <div className="prep-card">
            <h1>We couldn&apos;t find that shipment</h1>
            <p>This tracking link isn&apos;t valid. Please use the link in your latest email from Bimz, or call +1 (832) 359-9658.</p>
          </div>
        </div>
      </V5Frame>
    );
  }

  const status = ship.delivery_status === "delivered" ? "delivered" : String(j?.fulfilment_status || ship.delivery_status || "dispatched");
  const at = Math.max(0, STEPS.findIndex((s) => s.key === status));
  const carrierLink = carrierTrackingUrl(ship.carrier, ship.tracking_number);
  const delivered = status === "delivered";

  return (
    <V5Frame>
      <div className="wrap prep-wrap">
        <div className="prep-intro">
          <div className="eyebrow">Order {j?.shopify_order_name || ""}</div>
          <h1>{delivered ? "Delivered." : status === "out_for_delivery" ? "Arriving today." : "Your order is on its way."}</h1>
          <p>{delivered ? `Delivered ${fmt(ship.delivered_at) ?? ""}. We hope you love it.` : ship.estimated_delivery ? `Estimated delivery: ${fmt(ship.estimated_delivery)}.` : "We'll keep you updated by email at every step."}</p>
        </div>

        <div className="prep-card">
          <ol className="trk-steps" aria-label={`Status: ${STEPS[at].label}`}>
            {STEPS.map((s, i) => (
              <li key={s.key} className={i < at ? "done" : i === at ? "now" : undefined} aria-current={i === at ? "step" : undefined}>
                <span aria-hidden="true">{i < at || (i === at && delivered) ? "✓" : ""}</span>
                {s.label}
              </li>
            ))}
          </ol>
          <dl className="trk-kv">
            {ship.carrier ? <div><dt>Carrier</dt><dd>{ship.carrier}</dd></div> : null}
            {ship.tracking_number ? <div><dt>Tracking number</dt><dd className="v5tnum">{ship.tracking_number}</dd></div> : null}
            {ship.shipping_date ? <div><dt>Shipped</dt><dd>{fmt(ship.shipping_date)}</dd></div> : null}
            {ship.estimated_delivery && !delivered ? <div><dt>Estimated delivery</dt><dd>{fmt(ship.estimated_delivery)}</dd></div> : null}
            {delivered && ship.delivered_at ? <div><dt>Delivered</dt><dd>{fmt(ship.delivered_at)}</dd></div> : null}
          </dl>
          {carrierLink ? (
            <a className="trk-btn" href={carrierLink.url} target="_blank" rel="noopener noreferrer">Track with {carrierLink.label} ↗</a>
          ) : ship.tracking_number ? (
            <p className="prep-note">Use the tracking number above on your carrier&apos;s website for live updates.</p>
          ) : null}
          <p className="prep-note">Questions about your order? Reply to any Bimz email or call +1 (832) 359-9658.</p>
        </div>
      </div>
    </V5Frame>
  );
}
