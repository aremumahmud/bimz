import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAvailableDays } from "@/lib/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IANA = /^[A-Za-z_]+\/[A-Za-z_+\-0-9]+$/;

// Staff: read the current availability config (+ a short preview of the next open days).
export async function GET() {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = createAdminClient();
  const [{ data: settings }, { data: windows }, { data: blackouts }] = await Promise.all([
    db.from("booking_settings").select("timezone, slot_minutes, lead_hours, max_advance_days").eq("id", 1).maybeSingle(),
    db.from("availability_windows").select("id, weekday, start_min, end_min").order("weekday").order("start_min"),
    db.from("availability_blackouts").select("day, reason").order("day"),
  ]);
  let preview: Awaited<ReturnType<typeof getAvailableDays>>["days"] = [];
  try { preview = (await getAvailableDays()).days.slice(0, 10); } catch { /* preview is best-effort */ }
  return NextResponse.json({ ok: true, settings, windows: windows ?? [], blackouts: blackouts ?? [], preview });
}

// Staff: replace the whole config atomically-ish (settings + weekly windows + blackouts).
// Windows are validated (0–1440, end>start) and fully replaced so the admin UI is the
// single source of truth; booked slots are untouched.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as {
    settings?: { timezone?: string; slotMinutes?: number; leadHours?: number; maxAdvanceDays?: number };
    windows?: { weekday: number; start_min: number; end_min: number }[];
    blackouts?: { day: string; reason?: string }[];
  };
  const db = createAdminClient();

  if (b.settings) {
    const s = b.settings;
    const tz = typeof s.timezone === "string" && IANA.test(s.timezone) ? s.timezone : undefined;
    const clamp = (n: unknown, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(n))));
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (tz) patch.timezone = tz;
    if (s.slotMinutes != null) patch.slot_minutes = clamp(s.slotMinutes, 5, 480);
    if (s.leadHours != null) patch.lead_hours = clamp(s.leadHours, 0, 2160);
    if (s.maxAdvanceDays != null) patch.max_advance_days = clamp(s.maxAdvanceDays, 1, 365);
    const { error } = await db.from("booking_settings").update(patch).eq("id", 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 502 });
  }

  if (Array.isArray(b.windows)) {
    const clean = b.windows
      .map((w) => ({ weekday: Math.round(Number(w.weekday)), start_min: Math.round(Number(w.start_min)), end_min: Math.round(Number(w.end_min)) }))
      .filter((w) => w.weekday >= 0 && w.weekday <= 6 && w.start_min >= 0 && w.end_min <= 1440 && w.end_min > w.start_min);
    await db.from("availability_windows").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (clean.length) {
      const { error } = await db.from("availability_windows").insert(clean);
      if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    }
  }

  if (Array.isArray(b.blackouts)) {
    const clean = b.blackouts
      .map((x) => ({ day: String(x.day).slice(0, 10), reason: x.reason?.slice(0, 200) || null }))
      .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.day));
    await db.from("availability_blackouts").delete().neq("day", "0001-01-01");
    if (clean.length) {
      const { error } = await db.from("availability_blackouts").upsert(clean, { onConflict: "day" });
      if (error) return NextResponse.json({ error: error.message }, { status: 502 });
    }
  }

  return NextResponse.json({ ok: true });
}
