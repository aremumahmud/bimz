import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

// Admin-only: invite a new staff/admin user. Generates a Supabase invite link
// (works whether or not email delivery is configured) and sets their role.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (staff?.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { email?: string; role?: string };
  const email = b.email?.trim().toLowerCase();
  const role = b.role === "admin" ? "admin" : "staff";
  if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });

  const admin = createAdminClient();
  let userId: string | null = null;
  let link: string | null = null;

  const { data, error } = await admin.auth.admin.generateLink({ type: "invite", email });
  if (error) {
    // Likely already registered — find them and just set the role.
    const { data: list } = await admin.auth.admin.listUsers();
    const existing = list?.users.find((u) => u.email?.toLowerCase() === email);
    if (!existing) return NextResponse.json({ error: error.message }, { status: 502 });
    userId = existing.id;
  } else {
    userId = data.user?.id ?? null;
    link = data.properties?.action_link ?? null;
  }

  if (userId) {
    await admin.from("profiles").upsert({ id: userId, email, role });
  }
  return NextResponse.json({ ok: true, link, role, existed: !link });
}
