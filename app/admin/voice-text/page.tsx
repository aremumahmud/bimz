import VoiceConsole from "@/components/admin/VoiceConsole";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function VoiceTextPage() {
  await requireStaff();
  const db = createAdminClient();
  const [{ count: tasks }, { count: journeys }, { count: approvals }] = await Promise.all([
    db.from("tasks").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress", "waiting"]),
    db.from("order_journeys").select("id", { count: "exact", head: true }).neq("fulfilment_status", "delivered"),
    db.from("approvals").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <div className="adm-page adm-ai-page">
      <header className="adm-head">
        <h1>BIMZ AI · Voice (typed)</h1>
        <p>Press-to-talk or type. The hands-free <a href="/admin/voice">call experience</a> is the richer version.</p>
      </header>
      <VoiceConsole
        greeting={`You have ${tasks ?? 0} open tasks, ${journeys ?? 0} orders in progress${approvals ? `, and ${approvals} approvals waiting` : ""}.`}
      />
    </div>
  );
}
