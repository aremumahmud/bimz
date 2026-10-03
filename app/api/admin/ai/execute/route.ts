import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { adjustVariantInventory } from "@/lib/shopify/inventory";
import { updateProduct, getProductDetail } from "@/lib/shopify/adminProducts";
import { createPercentageDiscount } from "@/lib/shopify/discounts";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Executes a human-approved AI proposal: inventory_adjust, description_update,
// and sale_create all write to Shopify. Records an event for the audit trail.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { type?: string; params?: Record<string, unknown> };
  const db = createAdminClient();

  try {
    if (b.type === "inventory_adjust") {
      const variantId = b.params?.variantId as string;
      const delta = Number(b.params?.delta);
      if (!variantId || !Number.isFinite(delta)) return NextResponse.json({ error: "Missing variantId/delta" }, { status: 400 });
      const r = await adjustVariantInventory(variantId, delta);
      await db.from("events").insert({ type: "inventory.adjusted", user_id: staff.id, payload: { ...r, delta, by: staff.email } });
      return NextResponse.json({ ok: true, message: `${r.product}${r.variant ? ` (${r.variant})` : ""}: ${r.before} → ${r.after}` });
    }

    if (b.type === "description_update") {
      const productId = b.params?.productId as string;
      const after = String(b.params?.after ?? "");
      if (!productId || !after) return NextResponse.json({ error: "Missing productId/description" }, { status: 400 });
      await updateProduct({ id: productId, descriptionHtml: after });
      // Re-read from Shopify so the caller can verify the save actually landed.
      const fresh = await getProductDetail(productId);
      await db.from("events").insert({ type: "product.description_updated", user_id: staff.id, payload: { productId, product: b.params?.product, by: staff.email } });
      return NextResponse.json({ ok: true, message: `Description saved for ${b.params?.product ?? productId}.`, savedDescriptionHtml: fresh?.descriptionHtml ?? null });
    }

    if (b.type === "sale_create") {
      const percent = Number(b.params?.percent);
      if (!Number.isFinite(percent) || percent <= 0) return NextResponse.json({ error: "Invalid percent" }, { status: 400 });
      const productIds = (b.params?.productIds as string[]) ?? [];
      const r = await createPercentageDiscount({
        title: String(b.params?.title || `${percent}% Sale`),
        code: String(b.params?.code || `SALE${percent}`),
        percent,
        productIds,
        startsAt: (b.params?.startsOn as string) ?? null,
        endsAt: (b.params?.endsOn as string) ?? null,
      });
      await db.from("events").insert({ type: "sale.created", user_id: staff.id, payload: { ...r, percent, scope: b.params?.scope, targetLabel: b.params?.targetLabel, by: staff.email } });
      return NextResponse.json({ ok: true, message: `Sale live — code ${r.code} (${percent}% off ${b.params?.targetLabel ?? "all products"}), status ${r.status}.` });
    }

    return NextResponse.json({ error: "Unknown action type" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
