import { createAdminClient } from "@/lib/supabase/admin";
import ApprovalRow from "@/components/admin/ApprovalRow";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  await requireStaff();
  const db = createAdminClient();
  const { data } = await db
    .from("approvals")
    .select("id, type, status, payload, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Approvals</h1>
        <p>{rows.length} pending · AI-prepared actions never send until you approve them.</p>
      </header>
      <div className="adm-card">
        {rows.length === 0 ? (
          <p className="adm-empty">Nothing waiting for approval.</p>
        ) : (
          <div className="adm-approvals">
            {rows.map((r) => (
              <ApprovalRow key={r.id} approval={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
