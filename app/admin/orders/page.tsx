import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/format";
import Pager from "@/components/admin/Pager";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 25;

const STAGE_FILTERS: Record<string, string[]> = {
  supplier: ["supplier_pending", "supplier_confirmed", "received"],
  quality: ["quality_check", "approved"],
  dispatch: ["ready_for_dispatch", "dispatched"],
  shipping: ["in_transit"],
  delivered: ["delivered"],
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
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
              <thead><tr><th>Task</th><th>Waiting on</th><th>Due</th><th>Priority</th></tr></thead>
              <tbody>
                {(data ?? []).map((t) => (
                  <tr key={t.id}>
                    <td>{t.title}</td>
                    <td>{t.waiting_on ?? "—"}</td>
                    <td>{t.due_at ? new Date(t.due_at).toLocaleDateString() : "—"}</td>
                    <td><span className={`adm-pill prio-${t.priority}`}>{t.priority}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  let q = db
    .from("order_journeys")
    .select("id, shopify_order_name, stage, fulfilment_status, final_price, price_source, created_at, user_id", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (filter && STAGE_FILTERS[filter]) q = q.in("fulfilment_status", STAGE_FILTERS[filter]);
  const { data, count } = await q;
  const rows = data ?? [];
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="adm-page">
      <header className="adm-head"><h1>Orders</h1><p>Central fulfilment workspace.</p></header>
      <div className="adm-tabs">
        {["all", "supplier", "quality", "dispatch", "shipping", "delivered"].map((f) => (
          <Link key={f} href={f === "all" ? "/admin/orders" : `/admin/orders?filter=${f}`} className={(filter ?? "all") === f ? "on" : ""}>
            {f}
          </Link>
        ))}
      </div>
      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">No orders in this view yet. Journeys appear here once an order is placed.</p>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Order</th><th>Stage</th><th>Fulfilment</th><th>Price</th><th>Source</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/admin/orders/${r.id}`} className="adm-link">{r.shopify_order_name ?? r.id.slice(0, 8)}</Link></td>
                  <td>{r.stage}</td>
                  <td><span className="adm-pill">{r.fulfilment_status.replace(/_/g, " ")}</span></td>
                  <td>{r.final_price != null ? formatPrice(r.final_price) : "—"}</td>
                  <td>{r.price_source ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pager path="/admin/orders" params={{ filter }} page={page} totalPages={totalPages} />
    </div>
  );
}
