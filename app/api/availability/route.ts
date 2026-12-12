import { NextResponse } from "next/server";
import { getAvailableDays } from "@/lib/availability";
import { getStudios } from "@/lib/studios";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public: the real consultation slots a customer may pick (already filtered for
// lead time, horizon, blackouts and taken slots). Never cached — availability
// changes the moment a slot is booked or the admin edits hours.
// ?studio=<id> picks a studio that takes online bookings; without it (or for
// virtual calls) the primary studio's calendar is used.
export async function GET(req: Request) {
  try {
    const want = new URL(req.url).searchParams.get("studio");
    let studioId: string | null = null;
    if (want) {
      const { studios } = await getStudios();
      const s = studios.find((x) => x.id === want);
      if (!s || s.booking !== "online") {
        return NextResponse.json({ error: "That studio isn't taking online bookings.", timezone: "", slotMinutes: 60, days: [] }, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      studioId = s.id;
    }
    const data = await getAvailableDays({ studioId });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: String(e), timezone: "America/Chicago", slotMinutes: 60, days: [] }, { status: 502 });
  }
}
