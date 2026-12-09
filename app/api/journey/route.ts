import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emit } from "@/lib/journey/events";

export const runtime = "nodejs";

// Customer-triggered journey actions. Auth via the user's session; privileged
// writes go through the service-role client after we confirm the user.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    bookingId?: string;
    prefs?: Record<string, unknown>;
  };
  const db = createAdminClient();

  if (body.action === "consultation_booked") {
    // Capture the initial configuration (Flow 1) so the consultant sees it — no re-entry.
    const p = body.prefs ?? {};
    const { data: cfg } = await db
      .from("configurations")
      .insert({
        user_id: user.id,
        journey_type: (p.journeyType as string) ?? null,
        size: (p.size as string) ?? null,
        texture: (p.texture as string) ?? null,
        colour: (p.colour as string) ?? null,
        length: (p.length as string) ?? null,
        notes: (p.notes as string) ?? null,
        source: "profile",
      })
      .select("id")
      .maybeSingle();

    if (body.bookingId && cfg?.id) {
      await db.from("bookings").update({ configuration_id: cfg.id }).eq("id", body.bookingId).eq("user_id", user.id);
    }
    await emit("consultation.booked", {
      userId: user.id,
      payload: { bookingId: body.bookingId, configurationId: cfg?.id, prefs: p },
    });
    return NextResponse.json({ ok: true, configurationId: cfg?.id });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
