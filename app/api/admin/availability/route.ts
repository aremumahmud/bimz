import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAvailableDays } from "@/lib/availability";
import { getStudios, primaryOf } from "@/lib/studios";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IANA = /^[A-Za-z_]+\/[A-Za-z_+\-0-9]+$/;
const STUDIO_ID = /^[a-z0-9-]{2,40}$/;
const cap = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/<[^>]*>?/g, "").replace(/\s+/g, " ").trim().slice(0, n) : "");

/** Table names for a studio's calendar: the primary studio keeps the original tables. */
const tablesFor = (primary: boolean) =>
  primary ? { windows: "availability_windows", blackouts: "availability_blackouts" } : { windows: "studio_windows", blackouts: "studio_blackouts" };

// Staff: studios + one studio's hours, days off and rules (+ a short preview).
// ?studio=<id>, default the primary studio.
export async function GET(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  const { studios, migrated } = await getStudios();
  const want = new URL(req.url).searchParams.get("studio");
  const studio = studios.find((s) => s.id === want) ?? primaryOf(studios);
  const primary = studio.isPrimary || !migrated;
  const t = tablesFor(primary);

  let wq = db.from(t.windows).select("id, weekday, start_min, end_min").order("weekday").order("start_min");
  let bq = db.from(t.blackouts).select("day, reason").order("day");
  if (!primary) { wq = wq.eq("studio_id", studio.id); bq = bq.eq("studio_id", studio.id); }
  const [{ data: settings }, { data: windows }, { data: blackouts }] = await Promise.all([
    db.from("booking_settings").select("timezone, slot_minutes, lead_hours, max_advance_days").eq("id", 1).maybeSingle(),
    wq,
    bq,
  ]);
  let preview: Awaited<ReturnType<typeof getAvailableDays>>["days"] = [];
  try { preview = (await getAvailableDays({ studioId: studio.id })).days.slice(0, 10); } catch { /* preview is best-effort */ }
  return NextResponse.json({
    ok: true,
    migrated,
    studios,
    studio: studio.id,
    settings: settings ? { ...settings, timezone: primary ? settings.timezone : studio.timezone } : null,
    windows: windows ?? [],
    blackouts: blackouts ?? [],
    preview,
  });
}

type Body = {
  studio?: string;
  /** Studio details (name, place, phone, booking mode, timezone). */
  studioInfo?: { name?: string; place?: string; blurb?: string; phone?: string; booking?: string; timezone?: string; sort?: number };
  /** Create a new studio with this id (then edit it like any other). */
  createStudio?: { id?: string; name?: string; place?: string };
  /** Delete a non-primary studio that has no bookings. */
  deleteStudio?: string;
  settings?: { timezone?: string; slotMinutes?: number; leadHours?: number; maxAdvanceDays?: number };
  windows?: { weekday: number; start_min: number; end_min: number }[];
  blackouts?: { day: string; reason?: string }[];
};

// Staff: save one studio's details, hours, days off and the shared rules.
// Windows and days off are fully replaced so the admin UI is the source of truth;
// booked slots are untouched.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const db = createAdminClient();
  const { studios, migrated } = await getStudios();
  const clamp = (n: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(n))));

  if ((b.createStudio || b.deleteStudio || b.studioInfo) && !migrated) {
    return NextResponse.json({ error: "Studios can't be edited until database migration 0012 is applied." }, { status: 409 });
  }

  if (b.createStudio) {
    const id = String(b.createStudio.id || "").toLowerCase().trim();
    const name = cap(b.createStudio.name, 80);
    const place = cap(b.createStudio.place, 80);
    if (!STUDIO_ID.test(id)) return NextResponse.json({ error: "Studio ID: 2–40 lowercase letters, numbers or dashes (e.g. oakville)." }, { status: 400 });
    if (!name || !place) return NextResponse.json({ error: "Give the studio a name and a place." }, { status: 400 });
    const { error } = await db.from("studios").insert({ id, name, place, booking: "hidden", timezone: "America/Toronto", sort: studios.length });
    if (error) return NextResponse.json({ error: error.code === "23505" ? "A studio with that ID already exists." : error.message }, { status: 409 });
    return NextResponse.json({ ok: true, studio: id });
  }

  if (b.deleteStudio) {
    const s = studios.find((x) => x.id === b.deleteStudio);
    if (!s) return NextResponse.json({ error: "Studio not found." }, { status: 404 });
    if (s.isPrimary) return NextResponse.json({ error: "The main studio can't be deleted." }, { status: 400 });
    const { count } = await db.from("bookings").select("id", { count: "exact", head: true }).eq("studio_id", s.id);
    if (count) return NextResponse.json({ error: `${s.name} has ${count} booking(s). Set it to Hidden instead.` }, { status: 409 });
    const { error } = await db.from("studios").delete().eq("id", s.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    return NextResponse.json({ ok: true });
  }

  const studio = studios.find((s) => s.id === b.studio) ?? primaryOf(studios);
  const primary = studio.isPrimary || !migrated;
  const t = tablesFor(primary);

  if (b.studioInfo) {
    const i = b.studioInfo;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (i.name !== undefined) { const v = cap(i.name, 80); if (!v) return NextResponse.json({ error: "Studio name can't be empty." }, { status: 400 }); patch.name = v; }
    if (i.place !== undefined) { const v = cap(i.place, 80); if (!v) return NextResponse.json({ error: "Studio place can't be empty." }, { status: 400 }); patch.place = v; }
    if (i.blurb !== undefined) patch.blurb = cap(i.blurb, 160) || null;
    if (i.phone !== undefined) patch.phone = cap(i.phone, 40) || null;
    if (i.booking !== undefined) {
      if (!["online", "phone", "hidden"].includes(i.booking)) return NextResponse.json({ error: "Unknown booking mode." }, { status: 400 });
      if (studio.isPrimary && i.booking !== "online") return NextResponse.json({ error: "The main studio also hosts video calls, so it stays bookable online." }, { status: 400 });
      if (i.booking === "phone" && !(patch.phone ?? studio.phone)) return NextResponse.json({ error: "Add a phone number for a studio that books by phone." }, { status: 400 });
      patch.booking = i.booking;
    }
    if (i.timezone !== undefined && IANA.test(i.timezone)) patch.timezone = i.timezone;
    if (i.sort !== undefined) patch.sort = clamp(i.sort, 0, 99);
    const { error } = await db.from("studios").update(patch).eq("id", studio.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  }

  if (b.settings) {
    const s = b.settings;
    const tz = typeof s.timezone === "string" && IANA.test(s.timezone) ? s.timezone : undefined;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (tz && primary) patch.timezone = tz; // other studios keep their timezone on the studio row
    if (tz && !primary) {
      const { error } = await db.from("studios").update({ timezone: tz }).eq("id", studio.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    }
    if (s.slotMinutes != null) patch.slot_minutes = clamp(s.slotMinutes, 5, 480);
    if (s.leadHours != null) patch.lead_hours = clamp(s.leadHours, 0, 2160);
    if (s.maxAdvanceDays != null) patch.max_advance_days = clamp(s.maxAdvanceDays, 1, 365);
    const { error } = await db.from("booking_settings").update(patch).eq("id", 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  }

  if (Array.isArray(b.windows)) {
    const clean = b.windows
      .map((w) => ({ weekday: Math.round(Number(w.weekday)), start_min: Math.round(Number(w.start_min)), end_min: Math.round(Number(w.end_min)) }))
      .filter((w) => w.weekday >= 0 && w.weekday <= 6 && w.start_min >= 0 && w.end_min <= 1440 && w.end_min > w.start_min)
      .map((w) => (primary ? w : { ...w, studio_id: studio.id }));
    const del = primary
      ? db.from(t.windows).delete().neq("id", "00000000-0000-0000-0000-000000000000")
      : db.from(t.windows).delete().eq("studio_id", studio.id);
    const { error: delErr } = await del;
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 502 });
    if (clean.length) {
      const { error } = await db.from(t.windows).insert(clean);
      if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    }
  }

  if (Array.isArray(b.blackouts)) {
    const clean = b.blackouts
      .map((x) => ({ day: String(x.day).slice(0, 10), reason: cap(x.reason, 200) || null }))
      .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.day))
      .map((x) => (primary ? x : { ...x, studio_id: studio.id }));
    const del = primary
      ? db.from(t.blackouts).delete().neq("day", "0001-01-01")
      : db.from(t.blackouts).delete().eq("studio_id", studio.id);
    const { error: delErr } = await del;
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 502 });
    if (clean.length) {
      const { error } = await db.from(t.blackouts).upsert(clean, { onConflict: primary ? "day" : "studio_id,day" });
      if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    }
  }

  return NextResponse.json({ ok: true });
}
