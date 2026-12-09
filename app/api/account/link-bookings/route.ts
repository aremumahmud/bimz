import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/* Attach guest consultations to the signed-in client's account.
   Only for a CONFIRMED email address (otherwise anyone could claim someone
   else's bookings by signing up with their email). Matches guest bookings
   (user_id is null) whose saved contact email is the same, ignoring case. */
export async function POST() {
  let user: { id: string; email?: string | null; email_confirmed_at?: string | null } | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch {
    user = null;
  }
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const email = (user.email || "").trim().toLowerCase();
  if (!email || !user.email_confirmed_at) return NextResponse.json({ ok: true, linked: 0, reason: "email_not_confirmed" });

  const db = createAdminClient();
  // ilike with LIKE wildcards escaped = case-insensitive exact match.
  const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data, error } = await db
    .from("bookings")
    .update({ user_id: user.id })
    .is("user_id", null)
    .ilike("details->>email", pattern)
    .select("id");
  if (error) return NextResponse.json({ error: "Couldn't link bookings." }, { status: 500 });
  return NextResponse.json({ ok: true, linked: data?.length ?? 0 });
}
