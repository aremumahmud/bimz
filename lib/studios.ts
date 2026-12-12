import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { FALLBACK_STUDIOS, type Studio, type StudioBooking } from "@/lib/studioTypes";

// Studios from the `studios` table (migration 0012). Before the migration is
// applied the built-in list is returned and `migrated` is false, so callers know
// not to filter bookings by studio_id (the column doesn't exist yet).

type Row = { id: string; name: string; place: string; blurb: string | null; phone: string | null; booking: string; timezone: string; is_primary: boolean; sort: number };

const toStudio = (r: Row): Studio => ({
  id: r.id,
  name: r.name,
  place: r.place,
  blurb: r.blurb,
  phone: r.phone,
  booking: (["online", "phone", "hidden"].includes(r.booking) ? r.booking : "phone") as StudioBooking,
  timezone: r.timezone,
  isPrimary: r.is_primary,
  sort: r.sort,
});

export async function getStudios(): Promise<{ studios: Studio[]; migrated: boolean }> {
  try {
    const db = createAdminClient();
    const { data, error } = await db.from("studios").select("id, name, place, blurb, phone, booking, timezone, is_primary, sort").order("sort").order("name");
    if (error || !data?.length) return { studios: FALLBACK_STUDIOS, migrated: false };
    return { studios: (data as Row[]).map(toStudio), migrated: true };
  } catch {
    return { studios: FALLBACK_STUDIOS, migrated: false };
  }
}

export function primaryOf(studios: Studio[]): Studio {
  return studios.find((s) => s.isPrimary) ?? studios[0] ?? FALLBACK_STUDIOS[0];
}

/** The studio whose calendar a booking uses: virtual calls use the primary studio's. */
export async function calendarStudio(studioId?: string | null): Promise<{ studio: Studio; migrated: boolean }> {
  const { studios, migrated } = await getStudios();
  const s = studioId ? studios.find((x) => x.id === studioId) : undefined;
  return { studio: s ?? primaryOf(studios), migrated };
}
