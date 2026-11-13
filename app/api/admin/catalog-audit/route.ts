import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateProduct } from "@/lib/shopify/adminProducts";
import { revalidateStorefront } from "@/lib/revalidateStorefront";

export const runtime = "nodejs";

// Apply a reversible action from the catalog audit. "unpublish" sets the Shopify
// product to DRAFT (never deletes); "republish" restores it to ACTIVE. The other
// actions only record a decision. Entries on hold, or with more than one candidate,
// require an explicit productId so the wrong variant can't be touched.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { entryId?: string; action?: string; productId?: string; note?: string };
  if (!b.entryId || !b.action) return NextResponse.json({ error: "Missing entryId/action" }, { status: 400 });

  const db = createAdminClient();
  const { data: entry } = await db.from("catalog_audit").select("*").eq("id", b.entryId).maybeSingle();
  if (!entry) return NextResponse.json({ error: "Unknown entry" }, { status: 404 });

  const refs = (entry.refs as string[]) ?? [];
  const nowISO = new Date().toISOString();

  const record = async (resolution: string, appliedProductId: string | null) =>
    db.from("catalog_audit").update({ resolution, applied_product_id: appliedProductId, note: b.note ?? entry.note, resolved_at: nowISO, resolved_by: staff.id }).eq("id", b.entryId);

  try {
    if (b.action === "unpublish" || b.action === "republish") {
      // Resolve the exact product to act on — never guess when held or multi-variant.
      let productId = b.productId;
      if (!productId) {
        if (entry.hold) return NextResponse.json({ error: "This entry is on hold — choose the exact variant before applying." }, { status: 409 });
        if (refs.length !== 1) return NextResponse.json({ error: "Multiple candidates — choose the exact variant before applying." }, { status: 409 });
        productId = refs[0];
      }
      if (!refs.includes(productId)) return NextResponse.json({ error: "That product isn't a candidate for this entry." }, { status: 400 });

      const status = b.action === "unpublish" ? "DRAFT" : "ACTIVE";
      await updateProduct({ id: productId, status });
      await record(b.action === "unpublish" ? "unpublished" : "republished", productId);
      await db.from("events").insert({ type: "catalog.audit_action", user_id: staff.id, payload: { entryId: b.entryId, action: b.action, productId, by: staff.email } });
      revalidateStorefront();
      return NextResponse.json({ ok: true, resolution: b.action === "unpublish" ? "unpublished" : "republished", productId });
    }

    if (b.action === "mark") {
      const resolution = String((b as { resolution?: string }).resolution || "kept");
      const allowed = ["updated", "kept", "skipped", "pending"];
      if (!allowed.includes(resolution)) return NextResponse.json({ error: "Invalid resolution" }, { status: 400 });

      // Resetting an entry we UNPUBLISHED must truly undo it: the product was set
      // to DRAFT in Shopify, so clearing only the DB record would leave the store
      // product stuck in DRAFT. Restore it to ACTIVE first, then clear the record.
      if (resolution === "pending" && entry.resolution === "unpublished" && entry.applied_product_id) {
        await updateProduct({ id: entry.applied_product_id, status: "ACTIVE" });
        await db.from("events").insert({ type: "catalog.audit_action", user_id: staff.id, payload: { entryId: b.entryId, action: "reset_republish", productId: entry.applied_product_id, by: staff.email } });
      }

      // On reset, also drop the stored product id so a stale link isn't left behind.
      await record(resolution, resolution === "pending" ? null : (entry.applied_product_id ?? null));
      if (resolution === "pending" && entry.resolution === "unpublished") revalidateStorefront();
      return NextResponse.json({ ok: true, resolution });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
