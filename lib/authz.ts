import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StaffUser = { id: string; email: string | null; role: "staff" | "admin" };

/** Returns the signed-in staff/admin user, or null if not staff. Server-only. */
export async function getStaffUser(): Promise<StaffUser | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();
  const role = profile?.role;
  if (role !== "staff" && role !== "admin") return null;
  return { id: auth.user.id, email: auth.user.email ?? null, role };
}

/** True when the current session belongs to staff/admin. */
export async function isStaff(): Promise<boolean> {
  return (await getStaffUser()) !== null;
}
