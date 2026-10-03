import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { resolveVariantInventory } from "@/lib/shopify/inventory";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Creates a persisted inventory-adjust proposal for the one-click +N / −N buttons,
// so those actions go through the same bound-approval + execute-once path as the
// AI's own proposals (no client-fabricated params reach execute).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { variantId?: string; delta?: number };
  const variantId = b.variantId;
  const delta = Number(b.delta);
  if (!variantId || !Number.isFinite(delta) || delta === 0) return NextResponse.json({ error: "Missing variantId/delta" }, { status: 400 });

  const inv = await resolveVariantInventory(variantId);
  if (!inv) return NextResponse.json({ error: "Could not resolve that variant." }, { status: 404 });

  const summary = `Adjust ${inv.product}${inv.variant ? ` (${inv.variant})` : ""}: ${inv.available} → ${inv.available + delta} (${delta >= 0 ? "+" : ""}${delta}) at ${inv.locationName}`;
  const params = { variantId, delta, product: inv.product, variant: inv.variant, before: inv.available, after: inv.available + delta };
  const db = createAdminClient();
  const { data: saved } = await db
    .from("ai_proposals")
    .insert({ type: "inventory_adjust", summary, params, created_by: staff.id, status: "pending" })
    .select("id")
    .maybeSingle();
  if (!saved?.id) return NextResponse.json({ error: "Could not save proposal" }, { status: 502 });
  return NextResponse.json({ id: saved.id, type: "inventory_adjust", summary, params });
}
