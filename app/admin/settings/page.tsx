import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffUser } from "@/lib/authz";
import SettingsForm from "@/components/admin/SettingsForm";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireStaff();
  const staff = await getStaffUser();
  const db = createAdminClient();
  const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const { data: people } = await db
    .from("profiles")
    .select("id, email, full_name, role")
    .order("role", { ascending: false })
    .limit(200);

  return (
    <div className="adm-page">
      <header className="adm-head"><h1>Settings</h1><p>Business configuration.</p></header>
      <SettingsForm
        settings={(s?.data as Record<string, unknown>) ?? {}}
        people={people ?? []}
        isAdmin={staff?.role === "admin"}
      />
    </div>
  );
}
