import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { isSlotOffered } from "@/lib/availability";

export const runtime = "nodejs";

// Server-side booking save. Persists BEFORE returning success (guests included),
// guards against booking an already-taken slot, links the saved custom build,
// and kicks off the journey (configuration + consultation.booked).
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as {
    details?: { fullName?: string; email?: string; mobile?: string; note?: string };
    appointmentType?: string;
    appointmentWhen?: string;
    slotStart?: string;
    productHandle?: string;
    isCustom?: boolean;
    isMedical?: boolean;
    buildShareCode?: string;
    prefs?: Record<string, unknown>;
  };

  const details = b.details ?? {};
  if (!details.fullName?.trim() || !details.email?.trim()) {
    return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  }

  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    /* guest booking */
  }

  const db = createAdminClient();

  // Validate the chosen slot is genuinely one the availability engine offers (guards
  // against a stale slot booked after hours changed, or a hand-crafted time).
  let slotIso: string | null = null;
  if (b.slotStart) {
    const t = new Date(b.slotStart).getTime();
    if (!Number.isFinite(t)) return NextResponse.json({ error: "Invalid slot." }, { status: 400 });
    if (!(await isSlotOffered(b.slotStart))) {
      return NextResponse.json({ error: "That time isn't available — please pick another slot." }, { status: 409 });
    }
    slotIso = new Date(t).toISOString();
  }

  // Resolve a saved custom build (cross-device) by its share code.
  let buildId: string | null = null;
  let buildSelections: Record<string, unknown> | null = null;
  if (b.buildShareCode) {
    const { data: build } = await db
      .from("custom_builds")
      .select("id, selections")
      .eq("share_code", b.buildShareCode)
      .maybeSingle();
    buildId = build?.id ?? null;
    buildSelections = (build?.selections as Record<string, unknown>) ?? null;
  }

  const { data: bk, error } = await db
    .from("bookings")
    .insert({
      user_id: userId,
      appointment_type: b.appointmentType ?? null,
      appointment_when: b.appointmentWhen ?? null,
      slot_start: slotIso,
      product_handle: b.productHandle ?? null,
      is_custom: !!b.isCustom,
      is_medical: !!b.isMedical,
      status: "requested",
      notes: details.note ?? null,
      details: { fullName: details.fullName, email: details.email, mobile: details.mobile, note: details.note, buildShareCode: b.buildShareCode ?? null },
    })
    .select("id")
    .maybeSingle();

  if (error || !bk) {
    // Unique index on slot_start → someone grabbed this slot first (atomic guard).
    if (error && (error.code === "23505" || /bookings_slot_unique/.test(error.message || ""))) {
      return NextResponse.json({ error: "That time was just taken — please choose another slot." }, { status: 409 });
    }
    return NextResponse.json({ error: error?.message || "Could not save the booking." }, { status: 502 });
  }

  // Kick off the journey: capture the configuration (from the build if present,
  // else the posted prefs), link it to the booking, and emit the event.
  try {
    const p = b.prefs ?? {};
    const { data: cfg } = await db
      .from("configurations")
      .insert({
        user_id: userId,
        journey_type: (p.journeyType as string) ?? (b.isMedical ? "medical" : "fashion"),
        size: (buildSelections?.capSize as string) ?? (p.size as string) ?? null,
        texture: (buildSelections?.texture as string) ?? (p.texture as string) ?? null,
        colour: (buildSelections?.colour as string) ?? (p.colour as string) ?? null,
        length: (buildSelections?.lengthInches != null ? `${buildSelections.lengthInches}"` : (p.length as string)) ?? null,
        notes: (p.notes as string) ?? null,
        source: buildId ? "builder" : "profile",
        build_id: buildId,
      })
      .select("id")
      .maybeSingle();
    if (cfg?.id) await db.from("bookings").update({ configuration_id: cfg.id }).eq("id", bk.id);
    await emit("consultation.booked", { userId, orderJourneyId: null, payload: { bookingId: bk.id, configurationId: cfg?.id, buildId } });
  } catch {
    /* booking is saved; journey enrichment is best-effort */
  }

  return NextResponse.json({ ok: true, id: bk.id });
}
