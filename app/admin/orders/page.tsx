import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import Pager from "@/components/admin/Pager";
import TaskComplete from "@/components/admin/TaskComplete";
import { customerStageFor } from "@/lib/journey/stages";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 25;

// Orders is the fulfilment pipeline (payment → supplier → quality → dispatch).
// Shipping/delivery lives on its own page (/admin/shipping) and is referenced
// here via a compact status chip per order.
const STAGE_FILTERS: Record<string, string[]> = {
  payment: ["confirmed"],
  production: ["paid", "in_production", "supplier_pending", "supplier_confirmed", "received"],
  quality: ["quality_check", "approved"],
  dispatch: ["ready_for_dispatch", "dispatched"],
  shipping: ["in_transit"],
  delivered: ["delivered"],
};

const SUMMARY: { key: string; label: string }[] = [
  { key: "all", label: "All orders" },
  { key: "payment", label: "Payment" },
  { key: "production", label: "In production" },
  { key: "quality", label: "Quality" },
  { key: "dispatch", label: "Dispatch" },
  { key: "shipping", label: "In transit" },
  { key: "delivered", label: "Delivered" },
];

function shipChip(fulfilment: string, ship: { delivery_status?: string | null; tracking_number?: string | null } | undefined) {
  if (ship?.delivery_status === "delivered") return { cls: "ship-ok", text: "Delivered" };
  if (ship?.delivery_status === "in_transit" || fulfilment === "dispatched" || fulfilment === "in_transit")
    return { cls: "ship-transit", text: ship?.tracking_number ? `In transit · ${ship.tracking_number}` : "In transit" };
  if (fulfilment === "ready_for_dispatch" || fulfilment === "approved") return { cls: "ship-ready", text: "Ready to ship" };
  return { cls: "ship-none", text: "—" };
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  await requireStaff();
  const db = createAdminClient();
  const { filter, page: rawPage } = await searchParams;
  const page = Math.max(1, Number(rawPage) || 1);

  if (filter === "tasks") {
    const { data } = await db
      .from("tasks")
      .select("id, title, type, priority, waiting_on, due_at, status")
      .in("status", ["open", "in_progress", "waiting"])
      .order("due_at", { ascending: true });
    return (
      <div className="adm-page">
        <header className="adm-head"><h1>Follow-up Tasks</h1><p>{data?.length ?? 0} open</p></header>
        <div className="adm-card">
          {(data ?? []).length === 0 ? <p className="adm-empty">No open tasks.</p> : (
            <table className="adm-table">
              <thead><tr><th>Task</th><th>Waiting on</th><th>Due</th><th>Priority</th><th></th></tr></thead>
              <tbody>
                {(data ?? []).map((t) => (
                  <tr key={t.id}>
                    <td>{t.title}</td>
                    <td>{t.waiting_on ?? "—"}</td>
                    <td>{t.due_at ? new Date(t.due_at).toLocaleDateString() : "—"}</td>
                    <td><span className={`adm-pill prio-${t.priority}`}>{t.priority}</span></td>
                    <td><TaskComplete id={t.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // Counts per summary bucket (whole table — cheap, status-only).
  const { data: allStatuses } = await db.from("order_journeys").select("fulfilment_status");
  const countFor = (key: string) =>
    key === "all"
      ? (allStatuses?.length ?? 0)
      : (allStatuses ?? []).filter((r) => STAGE_FILTERS[key]?.includes(r.fulfilment_status)).length;

  // Paged rows for the active filter.
  let q = db
    .from("order_journeys")
    .select("id, shopify_order_name, stage, fulfilment_status, final_price, price_source, created_at, user_id", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (filter && STAGE_FILTERS[filter]) q = q.in("fulfilment_status", STAGE_FILTERS[filter]);
  const { data, count } = await q;
  const rows = data ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  // Join customers + shipments for just the rows on screen.
  const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))] as string[];
  const journeyIds = rows.map((r) => r.id);
  const [{ data: profs }, { data: ships }] = await Promise.all([
    userIds.length ? db.from("profiles").select("id, full_name, email").in("id", userIds) : Promise.resolve({ data: [] }),
    journeyIds.length ? db.from("shipments").select("order_journey_id, delivery_status, tracking_number").in("order_journey_id", journeyIds) : Promise.resolve({ data: [] }),
  ]);
  const nameBy = new Map((profs ?? []).map((p) => [p.id, (p.full_name as string) || (p.email as string) || "—"]));
  const shipBy = new Map((ships ?? []).map((s) => [s.order_journey_id, s]));

  return (
    <div className="adm-page">
      <header className="adm-head adm-head-row">
        <div><h1>Orders</h1><p>Fulfilment pipeline — payment through dispatch. <Link href="/admin/shipping" className="adm-link">Shipping &amp; delivery →</Link></p></div>
        <Link href="/admin/orders/new" className="adm-btn">+ Create order</Link>
      </header>

      <section className="adm-statstrip">
        {SUMMARY.map((s) => {
          const active = (filter ?? "all") === s.key;
          return (
            <Link key={s.key} href={s.key === "all" ? "/admin/orders" : `/admin/orders?filter=${s.key}`} className={`adm-stat ${active ? "on" : ""}`}>
              <b>{countFor(s.key)}</b>
              <span>{s.label}</span>
            </Link>
          );
        })}
      </section>

      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">No orders in this view yet. Journeys appear here once an order is placed.</p>
        ) : (
          <table className="adm-table adm-orders-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Stage</th><th>Shipping</th><th>Price</th><th>Placed</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const chip = shipChip(r.fulfilment_status, shipBy.get(r.id));
                return (
                  <tr key={r.id}>
                    <td><Link href={`/admin/orders/${r.id}`} className="adm-link">{r.shopify_order_name ?? r.id.slice(0, 8)}</Link></td>
                    <td className="adm-cell-muted">{r.user_id ? nameBy.get(r.user_id) ?? "—" : "Guest"}</td>
                    <td>
                      <span className="adm-pill">{r.fulfilment_status.replace(/_/g, " ")}</span>
                      <span className="adm-substage">{customerStageFor(r.fulfilment_status)}</span>
                    </td>
                    <td><Link href="/admin/shipping" className={`adm-shipchip ${chip.cls}`}>{chip.text}</Link></td>
                    <td>{r.final_price != null ? formatPrice(r.final_price) : "—"}</td>
                    <td className="adm-cell-muted">{new Date(r.created_at).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pager path="/admin/orders" params={{ filter }} page={page} totalPages={totalPages} />
    </div>
  );
}
