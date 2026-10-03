import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import OrderActions from "@/components/admin/OrderActions";
import { FULFILMENT_STATES } from "@/lib/journey/stages";

export const dynamic = "force-dynamic";

const CHECKLIST = [
  { key: "confirmed", label: "Payment / confirmed" },
  { key: "supplier_confirmed", label: "Supplier confirmed" },
  { key: "received", label: "Received" },
  { key: "approved", label: "Quality approved" },
  { key: "dispatched", label: "Dispatched" },
  { key: "delivered", label: "Delivered" },
];

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = createAdminClient();
  const { data: j } = await db.from("order_journeys").select("*").eq("id", id).maybeSingle();
  if (!j) notFound();

  const [{ data: spec }, { data: supplierTasks }, { data: quality }, { data: shipment }] = await Promise.all([
    j.specification_id ? db.from("specifications").select("*").eq("id", j.specification_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("supplier_tasks").select("*").eq("order_journey_id", j.id),
    db.from("quality_checks").select("*").eq("order_journey_id", j.id).maybeSingle(),
    db.from("shipments").select("*").eq("order_journey_id", j.id).maybeSingle(),
  ]);

  const stageIdx = FULFILMENT_STATES.indexOf(j.fulfilment_status as (typeof FULFILMENT_STATES)[number]);
  const reached = (key: string) => stageIdx >= FULFILMENT_STATES.indexOf(key as (typeof FULFILMENT_STATES)[number]);

  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/orders">← Orders</Link></div>
      <header className="adm-head">
        <h1>{j.shopify_order_name ?? `Journey ${j.id.slice(0, 8)}`}</h1>
        <p>{j.final_price != null ? formatPrice(j.final_price) : "Price TBC"} · {j.price_source ?? "—"} · stage: {j.stage}</p>
      </header>

      <div className="adm-grid2">
        <div className="adm-card">
          <h2>Fulfilment</h2>
          <div className="adm-check">
            {CHECKLIST.map((c) => (
              <div key={c.key} className={reached(c.key) ? "done" : j.fulfilment_status === c.key ? "now" : ""}>
                <em />{c.label}
              </div>
            ))}
          </div>
          <OrderActions journeyId={j.id} fulfilment={j.fulfilment_status} hasDraft={!!j.shopify_draft_order_id} hasSpec={!!spec} price={j.final_price} />
        </div>

        <div className="adm-card">
          <h2>Specification</h2>
          {spec ? (
            <dl className="adm-kv">
              <dt>Status</dt><dd>{(spec as { status: string }).status}</dd>
              {(["size", "texture", "colour", "length", "density", "construction", "cap", "special"] as const).map((k) =>
                (spec as Record<string, string | null>)[k] ? (
                  <><dt key={k} style={{ textTransform: "capitalize" }}>{k}</dt><dd>{(spec as Record<string, string>)[k]}</dd></>
                ) : null,
              )}
            </dl>
          ) : (
            <p className="adm-empty">No specification linked. Confirm one from the consultation.</p>
          )}
        </div>

        <div className="adm-card">
          <h2>Supplier</h2>
          {(supplierTasks ?? []).length === 0 ? (
            <p className="adm-empty">No supplier task yet.</p>
          ) : (
            (supplierTasks ?? []).map((t) => (
              <div key={t.id} className="adm-mini"><span className="adm-pill">{t.status.replace(/_/g, " ")}</span> {t.type ?? "order"}</div>
            ))
          )}
        </div>

        <div className="adm-card">
          <h2>Quality &amp; Shipping</h2>
          <dl className="adm-kv">
            <dt>Quality</dt><dd>{quality?.decision ?? "pending"}</dd>
            <dt>Carrier</dt><dd>{shipment?.carrier ?? "—"}</dd>
            <dt>Tracking</dt><dd>{shipment?.tracking_number ?? "—"}</dd>
            <dt>Delivery</dt><dd>{shipment?.delivery_status ?? "—"}</dd>
          </dl>
          <Link href="/admin/shipping" className="adm-link">Manage in Shipping →</Link>
        </div>
      </div>
    </div>
  );
}
