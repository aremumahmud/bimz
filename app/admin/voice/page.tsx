import VoiceCall from "@/components/admin/VoiceCall";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function VoicePage() {
  await requireStaff();
  const db = createAdminClient();
  const [{ count: tasks }, { count: journeys }, { count: approvals }] = await Promise.all([
    db.from("tasks").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress", "waiting"]),
    db.from("order_journeys").select("id", { count: "exact", head: true }).neq("fulfilment_status", "delivered"),
    db.from("approvals").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <div className="adm-page adm-call-page">
      <header className="adm-head">
        <h1>Call BIMZ AI</h1>
        <p>Hands-free. Talk naturally; low-risk changes you can confirm by voice, pricing &amp; sales still need a tap.</p>
      </header>
      <VoiceCall
        greeting={`You have ${tasks ?? 0} open tasks, ${journeys ?? 0} orders in progress${approvals ? `, and ${approvals} approvals waiting` : ""}.`}
      />
    </div>
  );
}
