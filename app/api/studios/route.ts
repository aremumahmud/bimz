import { NextResponse } from "next/server";
import { getStudios } from "@/lib/studios";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public: the studios shown on /booking (hidden ones left out). Edited in
// Admin → Availability → Studios.
export async function GET() {
  const { studios } = await getStudios();
  return NextResponse.json(
    { studios: studios.filter((s) => s.booking !== "hidden").map(({ id, name, place, blurb, phone, booking, isPrimary }) => ({ id, name, place, blurb, phone, booking, isPrimary })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
