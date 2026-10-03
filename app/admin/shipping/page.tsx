import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import ShippingActions from "@/components/admin/ShippingActions";

export const dynamic = "force-dynamic";

function fmt(d: string | null | undefined) {
  return d ? new Date(d).toLocaleDateString() : "—";
}

export default async function ShippingPage() {
  const db = createAdminClient();

  const [{ data: ready }, { data: ships }] = await Promise.all([
    db
      .from("order_journeys")
      .select("id, shopify_order_name, fulfilment_status, user_id, created_at")
      .in("fulfilment_status", ["approved", "ready_for_dispatch"])
      .order("created_at", { ascending: false }),
    db
      .from("shipments")
      .select("id, order_journey_id, user_id, carrier, tracking_number, shipping_date, estimated_delivery, delivery_status, delivered_at")
      .order("created_at", { ascending: false }),
  ]);

  const readyRows = ready ?? [];
  const shipRows = ships ?? [];
  const inTransit = shipRows.filter((s) => s.delivery_status !== "delivered");
  const delivered = shipRows.filter((s) => s.delivery_status === "delivered");

  // Resolve customer names + order names for everything on screen.
  const userIds = [...new Set([...readyRows, ...shipRows].map((r) => r.user_id).filter(Boolean))] as string[];
  const journeyIds = [...new Set(shipRows.map((s) => s.order_journey_id).filter(Boolean))] as string[];
  const [{ data: profs }, { data: journeys }] = await Promise.all([
    userIds.length ? db.from("profiles").select("id, full_name, email").in("id", userIds) : Promise.resolve({ data: [] }),
    journeyIds.length ? db.from("order_journeys").select("id, shopify_order_name").in("id", journeyIds) : Promise.resolve({ data: [] }),
  ]);
  const nameBy = new Map((profs ?? []).map((p) => [p.id, (p.full_name as string) || (p.email as string) || "—"]));
  const orderBy = new Map((journeys ?? []).map((j) => [j.id, (j.shopify_order_name as string) || j.id.slice(0, 8)]));
  const orderLabel = (jid: string | null) => (jid ? orderBy.get(jid) ?? jid.slice(0, 8) : "—");

  return (
    <div className="adm-page">
      <header className="adm-head"><h1>Shipping &amp; delivery</h1><p>Dispatch ready orders, track parcels in transit, and confirm deliveries. <Link href="/admin/orders" className="adm-link">← Back to orders</Link></p></header>

      <section className="adm-statstrip">
        <div className="adm-stat"><b>{readyRows.length}</b><span>Ready to ship</span></div>
        <div className="adm-stat"><b>{inTransit.length}</b><span>In transit</span></div>
        <div className="adm-stat"><b>{delivered.length}</b><span>Delivered</span></div>
      </section>

      <div className="adm-card">
        <h2>Ready to dispatch</h2>
        {readyRows.length === 0 ? (
          <p className="adm-empty">Nothing waiting to ship. Orders appear here once quality is approved.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Approved</th><th>Dispatch</th></tr></thead>
            <tbody>
              {readyRows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/orders/${r.id}`} className="adm-link">{r.shopify_order_name ?? r.id.slice(0, 8)}</Link></td>
                  <td className="adm-cell-muted">{r.user_id ? nameBy.get(r.user_id) ?? "—" : "Guest"}</td>
                  <td className="adm-cell-muted">{fmt(r.created_at)}</td>
                  <td><ShippingActions journeyId={r.id} mode="dispatch" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="adm-card">
        <h2>In transit</h2>
        {inTransit.length === 0 ? (
          <p className="adm-empty">No parcels in transit.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Carrier</th><th>Tracking</th><th>Shipped</th><th></th></tr></thead>
            <tbody>
              {inTransit.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/admin/orders/${s.order_journey_id}`} className="adm-link">{orderLabel(s.order_journey_id)}</Link></td>
                  <td className="adm-cell-muted">{s.user_id ? nameBy.get(s.user_id) ?? "—" : "—"}</td>
                  <td>{s.carrier ?? "—"}</td>
                  <td className="adm-mono">{s.tracking_number ?? "—"}</td>
                  <td className="adm-cell-muted">{fmt(s.shipping_date)}</td>
                  <td>{s.order_journey_id ? <ShippingActions journeyId={s.order_journey_id} mode="deliver" /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="adm-card">
        <h2>Delivered</h2>
        {delivered.length === 0 ? (
          <p className="adm-empty">No deliveries recorded yet.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Carrier</th><th>Tracking</th><th>Delivered</th></tr></thead>
            <tbody>
              {delivered.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/admin/orders/${s.order_journey_id}`} className="adm-link">{orderLabel(s.order_journey_id)}</Link></td>
                  <td className="adm-cell-muted">{s.user_id ? nameBy.get(s.user_id) ?? "—" : "—"}</td>
                  <td>{s.carrier ?? "—"}</td>
                  <td className="adm-mono">{s.tracking_number ?? "—"}</td>
                  <td className="adm-cell-muted">{fmt(s.delivered_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
