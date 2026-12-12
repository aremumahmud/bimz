import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";
import { isSlotOffered } from "@/lib/availability";
import { makeManageToken, manageTokenMatches, manageUrl } from "@/lib/bookingAccess";
import { sendBookingEmails } from "@/lib/bookingEmails";
import { siteUrl } from "@/lib/journey/notify";
import { getStudios, primaryOf } from "@/lib/studios";
import { whereLine } from "@/lib/studioTypes";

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
    /** "virtual" for a video call, or the id of a studio that takes online bookings. */
    studioId?: string;
    productHandle?: string;
    isCustom?: boolean;
    isMedical?: boolean;
    buildShareCode?: string;
    prefs?: Record<string, unknown>;
    /** reschedule: id of the client's existing booking to replace */
    rescheduleOf?: string;
    /** reschedule without an account: the private token from the confirmation email */
    rescheduleToken?: string;
    /** "aftercare" for a maintenance / fit-adjustment visit (from My Bimz) */
    purpose?: string;
    aftercareNeed?: string;
    aftercarePiece?: string;
  };

  const raw = b.details ?? {};
  const cap = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/<[^>]*>?/g, "").replace(/\s+/g, " ").trim().slice(0, n) : undefined);
  const details = { ...raw, fullName: cap(raw.fullName, 120), email: cap(raw.email, 200)?.toLowerCase(), mobile: cap(raw.mobile, 40), note: typeof raw.note === "string" ? raw.note.trim().slice(0, 2000) : undefined };
  if (!details.fullName || !details.email) {
    return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  }
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(details.email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  b.appointmentType = cap(b.appointmentType, 80);
  b.appointmentWhen = cap(b.appointmentWhen, 120);

  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    /* guest booking */
  }

  const db = createAdminClient();

  // Reschedule: allowed for the signed-in owner, or for anyone holding the
  // booking's private change link (guests). The booking must still be open.
  let rescheduleOf: string | null = null;
  let carriedMedical: boolean | null = null;
  let previousWhen: string | null = null;
  if (b.rescheduleOf) {
    const { data: old } = await db.from("bookings").select("id, user_id, status, appointment_when, details, is_medical").eq("id", b.rescheduleOf).maybeSingle();
    const ownerOk = Boolean(old && userId && old.user_id === userId);
    // Any change link we've sent for this booking works (the original + ones re-issued on confirmation).
    const od = (old?.details ?? {}) as { manageTokenHash?: string; manageTokenHashes?: string[] };
    const tokenOk = Boolean(old && [od.manageTokenHash, ...(od.manageTokenHashes ?? [])].some((h) => manageTokenMatches(b.rescheduleToken, h)));
    if (!old || (!ownerOk && !tokenOk)) {
      return NextResponse.json(
        { error: userId || b.rescheduleToken ? "We couldn't find that consultation." : "Please sign in, or use the link in your confirmation email, to change your consultation." },
        { status: userId || b.rescheduleToken ? 404 : 401 },
      );
    }
    if (["completed", "cancelled", "no_show"].includes(String(old.status))) {
      return NextResponse.json({ error: "That consultation can't be changed any more — please book a new one." }, { status: 409 });
    }
    rescheduleOf = old.id;
    carriedMedical = typeof old.is_medical === "boolean" ? old.is_medical : null;
    previousWhen = old.appointment_when ?? null;
  }

  const isAftercare = b.purpose === "aftercare";
  const aftercare = isAftercare
    ? { need: (b.aftercareNeed || "").slice(0, 60) || null, piece: (b.aftercarePiece || "").slice(0, 60) || null }
    : null;

  // Private "change your time" link for this booking (only its hash is stored).
  const manage = makeManageToken();

  // Which calendar: a studio that takes online bookings, or (video calls / older
  // clients that don't send one) the primary studio.
  const { studios, migrated } = await getStudios();
  const isVirtual = b.studioId === "virtual" || /virtual|online|video/i.test(b.appointmentType || "");
  let studio = primaryOf(studios);
  if (!isVirtual && b.studioId) {
    const s = studios.find((x) => x.id === b.studioId);
    if (!s || s.booking !== "online") return NextResponse.json({ error: "That studio isn't taking online bookings — please call to book." }, { status: 400 });
    studio = s;
  }
  const where = whereLine({ virtual: isVirtual, place: studio.place });

  // Validate the chosen slot is genuinely one the availability engine offers (guards
  // against a stale slot booked after hours changed, or a hand-crafted time).
  let slotIso: string | null = null;
  if (b.slotStart) {
    const t = new Date(b.slotStart).getTime();
    if (!Number.isFinite(t)) return NextResponse.json({ error: "Invalid slot." }, { status: 400 });
    if (!(await isSlotOffered(b.slotStart, studio.id))) {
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
      ...(migrated ? { studio_id: studio.id } : {}),
      product_handle: b.productHandle ?? null,
      is_custom: !!b.isCustom,
      is_medical: carriedMedical ?? !!b.isMedical,
      status: "requested",
      notes: details.note ?? null,
      details: { fullName: details.fullName, email: details.email, mobile: details.mobile, note: details.note, buildShareCode: b.buildShareCode ?? null, rescheduledFrom: rescheduleOf, manageTokenHash: manage.hash, purpose: isAftercare ? "aftercare" : "consultation", aftercare, where, studio: isVirtual ? "virtual" : studio.id },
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

  // Reschedule: the new booking is saved, so now release the old one. Cancelling
  // frees its slot (the unique slot index ignores cancelled bookings). If this
  // fails, staff still see both; the new one carries rescheduledFrom.
  if (rescheduleOf) {
    await db.from("bookings").update({ status: "cancelled" }).eq("id", rescheduleOf);
  }

  // Confirmation to the client (with the private change link) + notice to Bimz.
  try {
    await sendBookingEmails({
      kind: rescheduleOf ? "moved" : "booked",
      bookingId: bk.id,
      name: details.fullName!.trim(),
      email: details.email!.trim(),
      phone: details.mobile ?? null,
      note: details.note ?? null,
      appointmentType: b.appointmentType ?? null,
      where,
      when: b.appointmentWhen ?? null,
      previousWhen,
      isMedical: !!b.isMedical,
      isGuest: !userId,
      aftercare,
      manageLink: manageUrl(siteUrl(), { bookingId: bk.id, token: manage.token, appointmentType: b.appointmentType, when: b.appointmentWhen, studio: isVirtual ? "virtual" : studio.id }),
    });
  } catch {
    /* emails are best-effort and logged; the booking is saved */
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
