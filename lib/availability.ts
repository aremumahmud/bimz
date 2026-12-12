import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { calendarStudio } from "@/lib/studios";

// Consultation availability engine. All stored hours are shop-local (minutes from
// midnight in the configured timezone); this module converts them to exact UTC
// instants (DST-safe) and filters out anything past the lead time, beyond the
// horizon, blacked out, or already booked. The DB's unique index on slot_start is
// the final guard against double-booking under a race — this is the soft filter.

export type Settings = { timezone: string; slotMinutes: number; leadHours: number; maxAdvanceDays: number };
export type Window = { id: string; weekday: number; start_min: number; end_min: number };
export type Slot = { iso: string; label: string };
export type Day = { date: string; weekday: number; label: string; slots: Slot[] };

const DEFAULTS: Settings = { timezone: "America/Chicago", slotMinutes: 60, leadHours: 24, maxAdvanceDays: 60 };

/** Booking rules. Slot length, notice and horizon are shared by all studios; the
 *  timezone is the studio's own (the primary studio's lives in booking_settings). */
export async function getSettings(): Promise<Settings> {
  const db = createAdminClient();
  const { data } = await db.from("booking_settings").select("timezone, slot_minutes, lead_hours, max_advance_days").eq("id", 1).maybeSingle();
  if (!data) return DEFAULTS;
  return {
    timezone: data.timezone || DEFAULTS.timezone,
    slotMinutes: data.slot_minutes || DEFAULTS.slotMinutes,
    leadHours: data.lead_hours ?? DEFAULTS.leadHours,
    maxAdvanceDays: data.max_advance_days || DEFAULTS.maxAdvanceDays,
  };
}

// Minutes a timezone is ahead of UTC at a given instant (handles DST).
function tzOffsetMinutes(utcMs: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p: Record<string, number> = {};
  for (const part of dtf.formatToParts(new Date(utcMs))) if (part.type !== "literal") p[part.type] = Number(part.value);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second);
  return (asUTC - utcMs) / 60000;
}

// Convert a shop-local wall-clock (y,m0,d,h,mi) to the exact UTC instant (ms).
// Two passes resolve the offset correctly across DST boundaries.
function zonedWallToUtc(y: number, m0: number, d: number, h: number, mi: number, tz: string): number {
  let guess = Date.UTC(y, m0, d, h, mi);
  for (let i = 0; i < 2; i++) guess = Date.UTC(y, m0, d, h, mi) - tzOffsetMinutes(guess, tz) * 60000;
  return guess;
}

// The shop-local calendar date (y, m0, d, weekday) for a given instant.
function localParts(utcMs: number, tz: string) {
  const dtf = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(new Date(utcMs))) if (part.type !== "literal") p[part.type] = part.value;
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { y: Number(p.year), m0: Number(p.month) - 1, d: Number(p.day), weekday: wd };
}

function fmtTime(utcMs: number, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(utcMs));
}
function fmtDayLabel(utcMs: number, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(new Date(utcMs));
}
const pad = (n: number) => String(n).padStart(2, "0");

/** Available consultation slots grouped by shop-local day. `includeEmpty` returns
 *  open days with no remaining slots too (used by the admin preview). */
export async function getAvailableDays(opts: { includeEmpty?: boolean; studioId?: string | null } = {}): Promise<{ timezone: string; slotMinutes: number; studioId: string; days: Day[] }> {
  const db = createAdminClient();
  const [settings, { studio, migrated }] = await Promise.all([getSettings(), calendarStudio(opts.studioId)]);
  // The primary studio (and virtual calls) use the original tables; other studios their own.
  const primary = studio.isPrimary || !migrated;
  const tz = primary ? settings.timezone : studio.timezone;

  const [{ data: wins }, { data: blk }] = await Promise.all(
    primary
      ? [db.from("availability_windows").select("id, weekday, start_min, end_min"), db.from("availability_blackouts").select("day")]
      : [db.from("studio_windows").select("id, weekday, start_min, end_min").eq("studio_id", studio.id), db.from("studio_blackouts").select("day").eq("studio_id", studio.id)],
  );
  const windows = (wins ?? []) as Window[];
  const blackouts = new Set((blk ?? []).map((b) => b.day as string)); // 'YYYY-MM-DD'

  const now = Date.now();
  const earliest = now + settings.leadHours * 3600_000;

  // Booked slots in the horizon (exclude cancelled). Compared as exact ISO instants.
  const horizonEnd = now + (settings.maxAdvanceDays + 2) * 86400_000;
  let bq = db
    .from("bookings")
    .select("slot_start, status")
    .gte("slot_start", new Date(now - 3600_000).toISOString())
    .lte("slot_start", new Date(horizonEnd).toISOString())
    .neq("status", "cancelled");
  // Only this calendar's bookings (rows without a studio belong to the primary one).
  if (migrated) bq = primary ? bq.or(`studio_id.is.null,studio_id.eq.${studio.id}`) : bq.eq("studio_id", studio.id);
  const { data: booked, error: bookedErr } = await bq;
  if (bookedErr) throw new Error(`Could not read bookings: ${bookedErr.message}`);
  const taken = new Set((booked ?? []).filter((b) => b.slot_start).map((b) => new Date(b.slot_start as string).getTime()));

  const byWeekday = new Map<number, Window[]>();
  for (const w of windows) (byWeekday.get(w.weekday) ?? byWeekday.set(w.weekday, []).get(w.weekday)!).push(w);

  const days: Day[] = [];
  const todayLocal = localParts(now, tz);
  for (let offset = 0; offset <= settings.maxAdvanceDays; offset++) {
    // Advance by whole local days from local midnight to stay DST-correct.
    const dayAnchor = zonedWallToUtc(todayLocal.y, todayLocal.m0, todayLocal.d + offset, 12, 0, tz);
    const lp = localParts(dayAnchor, tz);
    const dateStr = `${lp.y}-${pad(lp.m0 + 1)}-${pad(lp.d)}`;
    if (blackouts.has(dateStr)) continue;

    const wins2 = byWeekday.get(lp.weekday) ?? [];
    if (!wins2.length) continue;

    const instants = new Set<number>();
    for (const w of wins2) {
      for (let m = w.start_min; m + settings.slotMinutes <= w.end_min; m += settings.slotMinutes) {
        const utc = zonedWallToUtc(lp.y, lp.m0, lp.d, Math.floor(m / 60), m % 60, tz);
        if (utc < earliest) continue;          // too soon (lead time) / in the past
        if (taken.has(utc)) continue;           // already booked
        instants.add(utc);
      }
    }
    if (!instants.size && !opts.includeEmpty) continue;

    const slots = [...instants].sort((a, b) => a - b).map((u) => ({ iso: new Date(u).toISOString(), label: fmtTime(u, tz) }));
    days.push({ date: dateStr, weekday: lp.weekday, label: fmtDayLabel(dayAnchor, tz), slots });
  }

  return { timezone: tz, slotMinutes: settings.slotMinutes, studioId: studio.id, days };
}

/** Validate that a proposed ISO slot is genuinely offered (defends the booking
 *  write against a stale or hand-crafted slot that the picker would never show). */
export async function isSlotOffered(iso: string, studioId?: string | null): Promise<boolean> {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return false;
  const { days } = await getAvailableDays({ studioId });
  const target = new Date(t).toISOString();
  return days.some((d) => d.slots.some((s) => s.iso === target));
}
