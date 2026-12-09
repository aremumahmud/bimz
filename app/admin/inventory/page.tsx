import { createAdminClient } from "@/lib/supabase/admin";
import { listInventory, summariseStock } from "@/lib/shopify/inventory";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  await requireStaff();
  const db = createAdminClient();
  const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const inv = (s?.data as { inventory?: { defaultThreshold?: number; perSku?: Record<string, number> } })?.inventory ?? {};
  const threshold = inv.defaultThreshold ?? 5;

  let items: Awaited<ReturnType<typeof listInventory>> = [];
  let error: string | null = null;
  try {
    items = await listInventory();
  } catch (e) {
    error = String(e);
  }
  const sum = summariseStock(items, { defaultThreshold: threshold, perSku: inv.perSku });

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Inventory</h1>
        <p>Live from Shopify · low-stock threshold {threshold} (set in Settings).</p>
      </header>

      {error ? (
        <div className="adm-card"><p className="adm-empty">Couldn&apos;t read inventory: {error}</p></div>
      ) : !sum.anyTracked ? (
        <div className="adm-card">
          <p className="adm-empty">
            Inventory tracking isn&apos;t enabled on your Shopify products yet. Turn on &quot;Track quantity&quot;
            on products in Shopify and stock will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          <section className="adm-kpis">
            <div className="adm-kpi"><span className="adm-kpi-label">Tracked variants</span><b className="adm-kpi-val">{sum.tracked}</b></div>
            <div className={`adm-kpi ${sum.low.length ? "alert" : ""}`}><span className="adm-kpi-label">Low stock</span><b className="adm-kpi-val">{sum.low.length}</b></div>
            <div className={`adm-kpi ${sum.out.length ? "alert" : ""}`}><span className="adm-kpi-label">Out of stock</span><b className="adm-kpi-val">{sum.out.length}</b></div>
          </section>

          <div className="adm-card">
            <h2>Needs attention</h2>
            {sum.low.length + sum.out.length === 0 ? (
              <p className="adm-empty">All tracked items are above threshold.</p>
            ) : (
              <table className="adm-table">
                <thead><tr><th>Product</th><th>Variant</th><th>SKU</th><th>Available</th><th>Status</th></tr></thead>
                <tbody>
                  {[...sum.out, ...sum.low].map((i) => (
                    <tr key={i.variantId}>
                      <td>{i.product}</td>
                      <td>{i.variant || "—"}</td>
                      <td>{i.sku || "—"}</td>
                      <td>{i.available}</td>
                      <td><span className={`adm-pill ${i.available <= 0 ? "prio-critical" : "prio-attention"}`}>{i.available <= 0 ? "out" : "low"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
