import { createAdminClient } from "@/lib/supabase/admin";
import { listProducts, type AdminProductRow } from "@/lib/shopify/adminProducts";
import AuditRow, { type AuditEntry, type LiveProduct } from "@/components/admin/AuditRow";
import BulkRemoveButton from "@/components/admin/BulkRemoveButton";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

const STATUS_ORDER = ["Remove", "Update", "Review", "Uncertain", "Keep"] as const;
const STATUS_BLURB: Record<string, string> = {
  Remove: "Reversible unpublish (status → Draft). Held/multi-variant entries need a variant chosen first.",
  Update: "Media / price / spec edits — open the product to make the change, then mark it updated.",
  Review: "Supplied catalog records (toppers / evening addendum) with no confirmed target. Match an existing product before any create/update, then mark matched.",
  Uncertain: "Needs Bimpe's clarification. No destructive action until the instruction is resolved.",
  Keep: "Acknowledge and leave as-is.",
};

export default async function CatalogAuditPage() {
  await requireStaff();
  const db = createAdminClient();
  const { data } = await db.from("catalog_audit").select("*").order("id", { ascending: true });
  const entries = (data ?? []) as AuditEntry[];

  // Live Shopify status/title/image for each referenced product (one bulk call).
  const liveById: Record<string, LiveProduct> = {};
  try {
    const products: AdminProductRow[] = await listProducts();
    for (const p of products) liveById[p.id] = { status: p.status, title: p.title, image: p.image };
  } catch {
    /* show stored data without live status if Shopify is unreachable */
  }

  const byResolution = entries.reduce<Record<string, number>>((m, e) => ((m[e.resolution] = (m[e.resolution] ?? 0) + 1), m), {});
  const done = entries.filter((e) => e.resolution !== "pending").length;
  const readyRemovals = entries.filter(
    (e) => e.status === "Remove" && e.resolution === "pending" && !(e.hold && e.hold.trim()) && Array.isArray(e.refs) && e.refs.length === 1,
  ).length;
  const medical = entries.filter((e) => e.medical).length;
  const fashion = entries.filter((e) => !e.medical && (e.category || "").includes("fashion")).length;
  const topper = entries.filter((e) => (e.category || "").includes("topper")).length;

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Catalog Audit</h1>
        <p>{entries.length} entries from the WhatsApp product audit · {done} actioned · {entries.length - done} pending. Unpublishing is reversible (Draft, never deleted).</p>
        <p className="adm-note">Designation: {medical} medical · {fashion} fashion · {topper} topper · {entries.length - medical - fashion - topper} unconfirmed.</p>
      </header>

      <section className="adm-kpis">
        {STATUS_ORDER.map((s) => (
          <div className="adm-kpi" key={s}>
            <span className="adm-kpi-label">{s}</span>
            <b className="adm-kpi-val">{entries.filter((e) => e.status === s).length}</b>
            <span className="adm-kpi-sub">{entries.filter((e) => e.status === s && e.resolution !== "pending").length} actioned</span>
          </div>
        ))}
      </section>

      {Object.keys(byResolution).length > 1 ? (
        <p className="adm-note">Resolutions: {Object.entries(byResolution).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>
      ) : null}

      {STATUS_ORDER.map((status) => {
        const group = entries.filter((e) => e.status === status);
        if (!group.length) return null;
        return (
          <section className="adm-report-group" key={status}>
            <h2 className="adm-report-h">{status} · {group.length}</h2>
            <p className="adm-note">{STATUS_BLURB[status]}</p>
            {status === "Remove" ? <BulkRemoveButton ready={readyRemovals} /> : null}
            <div className="adm-audit-list">
              {group.map((e) => <AuditRow key={e.id} entry={e} liveById={liveById} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
