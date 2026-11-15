import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateProduct } from "@/lib/shopify/adminProducts";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

export const runtime = "nodejs";

// Bulk-apply ONLY the unambiguous, reversible removals from the catalog audit:
// status "Remove", not on hold, exactly one candidate product id, still pending.
// Each is set to DRAFT (never deleted) and recorded individually, so every one can
// still be re-published or reset per-row afterwards. Anything held, multi-candidate,
// targetless, or already actioned is skipped — a matching candidate ID is not approval,
// so nothing requiring a judgement call is touched here.
export async function POST() {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = createAdminClient();
  const { data } = await db
    .from("catalog_audit")
    .select("id, status, hold, refs, resolution")
    .eq("status", "Remove")
    .eq("resolution", "pending");

  const entries = (data ?? []) as { id: string; status: string; hold: string | null; refs: string[]; resolution: string }[];
  const ready = entries.filter((e) => !(e.hold && e.hold.trim()) && Array.isArray(e.refs) && e.refs.length === 1);

  const applied: { id: string; productId: string }[] = [];
  const failed: { id: string; error: string }[] = [];
  const nowISO = new Date().toISOString();

  for (const e of ready) {
    const productId = e.refs[0];
    try {
      await updateProduct({ id: productId, status: "DRAFT" });
      await db.from("catalog_audit").update({ resolution: "unpublished", applied_product_id: productId, resolved_at: nowISO, resolved_by: staff.id }).eq("id", e.id).eq("resolution", "pending");
      await db.from("events").insert({ type: "catalog.audit_action", user_id: staff.id, payload: { entryId: e.id, action: "unpublish", productId, by: staff.email, bulk: true } });
      applied.push({ id: e.id, productId });
    } catch (err) {
      failed.push({ id: e.id, error: String(err) });
    }
  }

  if (applied.length) revalidateStorefront();
  const skipped = entries.length - ready.length;
  return NextResponse.json({ ok: true, applied: applied.length, failed: failed.length, skipped, details: { applied, failed } });
}
