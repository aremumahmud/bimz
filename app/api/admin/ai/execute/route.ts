import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { adjustVariantInventory, resolveVariantInventory } from "@/lib/shopify/inventory";
import { updateProduct, getProductDetail } from "@/lib/shopify/adminProducts";
import { createPercentageDiscount } from "@/lib/shopify/discounts";
import { revalidateStorefront } from "@/lib/revalidateStorefront";
import { createAdminClient } from "@/lib/supabase/admin";
import { movePipelineCard } from "@/lib/pipelineMove";
import type { TrackKey } from "@/lib/pipeline";

export const runtime = "nodejs";

// Executes a human-approved AI proposal. The browser sends ONLY a proposalId;
// the authoritative type + params are reloaded from `ai_proposals` so the
// executed action is exactly what was proposed and shown (never client params).
// The proposal is atomically claimed (pending → executing) so a double-click or
// replay can execute it at most once.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { proposalId?: string };
  const proposalId = b.proposalId;
  if (!proposalId) return NextResponse.json({ error: "Missing proposalId" }, { status: 400 });

  const db = createAdminClient();

  // Atomic claim: flip pending → executing and return the row only if we won the race.
  const { data: claimed } = await db
    .from("ai_proposals")
    .update({ status: "executing" })
    .eq("id", proposalId)
    .eq("status", "pending")
    .select("id, type, params")
    .maybeSingle();

  if (!claimed) {
    const { data: existing } = await db.from("ai_proposals").select("status").eq("id", proposalId).maybeSingle();
    if (!existing) return NextResponse.json({ error: "Unknown proposal" }, { status: 404 });
    if (existing.status === "executed") return NextResponse.json({ error: "Already executed" }, { status: 409 });
    if (existing.status === "executing") return NextResponse.json({ error: "Execution already in progress" }, { status: 409 });
    return NextResponse.json({ error: `Proposal is ${existing.status}` }, { status: 409 });
  }

  const type = claimed.type as string;
  const params = (claimed.params ?? {}) as Record<string, unknown>;

  const finish = async (ok: boolean, result: Record<string, unknown>) => {
    await db.from("ai_proposals").update({ status: ok ? "executed" : "pending", executed_at: ok ? new Date().toISOString() : null, result }).eq("id", proposalId);
  };

  try {
    if (type === "pipeline_move") {
      const res = await movePipelineCard(staff, {
        track: params.track as TrackKey,
        id: params.id as string,
        status: params.status as string,
        notify: Boolean(params.notify),
        carrier: (params.carrier as string) || undefined,
        tracking: (params.tracking as string) || undefined,
        eta: (params.eta as string) || undefined,
      });
      const out = (await res.json().catch(() => ({}))) as { error?: string; emailed?: boolean; emailError?: string | null };
      if (!res.ok) {
        await finish(false, { error: out.error });
        return NextResponse.json({ error: out.error || "Couldn't move the card." }, { status: res.status });
      }
      const msg = `${params.name} moved${out.emailed ? " — client emailed" : out.emailError ? ` — email not sent (${out.emailError})` : ""}.`;
      await db.from("events").insert({ type: "pipeline.moved", user_id: staff.id, payload: { ...params, by: staff.email, proposalId, via: "bimz_ai" } });
      await finish(true, { message: msg });
      return NextResponse.json({ ok: true, message: msg });
    }

    if (type === "inventory_adjust") {
      const variantId = params.variantId as string;
      const delta = Number(params.delta);
      const r = await adjustVariantInventory(variantId, delta);
      // Confirm by an independent re-read of the live quantity.
      const after = await resolveVariantInventory(variantId);
      await db.from("events").insert({ type: "inventory.adjusted", user_id: staff.id, payload: { ...r, delta, by: staff.email, proposalId } });
      const msg = `${r.product}${r.variant ? ` (${r.variant})` : ""}: ${r.before} → ${after?.available ?? r.after} (confirmed)`;
      await finish(true, { message: msg, confirmedAvailable: after?.available ?? null });
      revalidateStorefront();
      return NextResponse.json({ ok: true, message: msg });
    }

    if (type === "description_update") {
      const productId = params.productId as string;
      const afterHtml = String(params.after ?? "");
      await updateProduct({ id: productId, descriptionHtml: afterHtml });
      const fresh = await getProductDetail(productId);
      const saved = (fresh?.descriptionHtml ?? "") === afterHtml;
      await db.from("events").insert({ type: "product.description_updated", user_id: staff.id, payload: { productId, product: params.product, by: staff.email, proposalId, saved } });
      const msg = saved ? `Description saved for ${params.product ?? productId} (re-read confirmed).` : `Description update sent for ${params.product ?? productId}, but the re-read didn't match — please verify.`;
      await finish(true, { message: msg });
      revalidateStorefront();
      return NextResponse.json({ ok: true, message: msg, savedDescriptionHtml: fresh?.descriptionHtml ?? null });
    }

    if (type === "name_update") {
      const productId = params.productId as string;
      const after = String(params.after ?? "").trim();
      if (!after) { await finish(false, { error: "No new name" }); return NextResponse.json({ error: "No new name provided" }, { status: 400 }); }
      await updateProduct({ id: productId, title: after });
      const fresh = await getProductDetail(productId);
      const saved = (fresh?.title ?? "") === after;
      await db.from("events").insert({ type: "product.renamed", user_id: staff.id, payload: { productId, before: params.before, after, by: staff.email, proposalId, saved } });
      const msg = saved ? `Renamed to “${after}” (re-read confirmed).` : `Rename sent for ${params.before ?? productId}, but the re-read didn't match — please verify.`;
      await finish(true, { message: msg });
      revalidateStorefront();
      return NextResponse.json({ ok: true, message: msg });
    }

    if (type === "sale_create") {
      const percent = Number(params.percent);
      const productIds = (params.productIds as string[]) ?? [];
      const r = await createPercentageDiscount({
        title: String(params.title || `${percent}% Sale`),
        code: String(params.code || `SALE${percent}`),
        percent,
        productIds,
        startsAt: (params.startsOn as string) ?? null,
        endsAt: (params.endsOn as string) ?? null,
      });
      await db.from("events").insert({ type: "sale.created", user_id: staff.id, payload: { ...r, percent, scope: params.scope, targetLabel: params.targetLabel, by: staff.email, proposalId } });
      const msg = `Sale live — code ${r.code} (${percent}% off ${params.targetLabel ?? "all products"}), status ${r.status}.`;
      await finish(true, { message: msg });
      revalidateStorefront();
      return NextResponse.json({ ok: true, message: msg });
    }

    await finish(false, { error: "Unknown action type" });
    return NextResponse.json({ error: "Unknown action type" }, { status: 400 });
  } catch (e) {
    await finish(false, { error: String(e) }); // release the claim so it can be retried
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
