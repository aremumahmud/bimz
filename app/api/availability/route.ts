import { NextResponse } from "next/server";
import { getAvailableDays } from "@/lib/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public: the real consultation slots a customer may pick (already filtered for
// lead time, horizon, blackouts and taken slots). Never cached — availability
// changes the moment a slot is booked or the admin edits hours.
export async function GET() {
  try {
    const data = await getAvailableDays();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: String(e), timezone: "America/Chicago", slotMinutes: 60, days: [] }, { status: 502 });
  }
}
