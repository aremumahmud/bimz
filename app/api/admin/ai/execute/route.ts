import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { adjustVariantInventory } from "@/lib/shopify/inventory";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Executes a human-approved AI proposal. Currently: inventory_adjust (writes to
// Shopify). Records an event for the audit trail.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { type?: string; params?: Record<string, unknown> };

  try {
    if (b.type === "inventory_adjust") {
      const variantId = b.params?.variantId as string;
      const delta = Number(b.params?.delta);
      if (!variantId || !Number.isFinite(delta)) return NextResponse.json({ error: "Missing variantId/delta" }, { status: 400 });
      const r = await adjustVariantInventory(variantId, delta);
      const db = createAdminClient();
      await db.from("events").insert({ type: "inventory.adjusted", user_id: staff.id, payload: { ...r, delta, by: staff.email } });
      return NextResponse.json({ ok: true, message: `${r.product}${r.variant ? ` (${r.variant})` : ""}: ${r.before} → ${r.after}` });
    }
    return NextResponse.json({ error: "Unknown action type" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
