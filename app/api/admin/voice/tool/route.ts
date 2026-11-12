import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { READ_TOOLS, PROPOSE_TOOLS, runReadTool, buildProposal } from "@/lib/ai/assistant";

export const runtime = "nodejs";

const READ_NAMES = new Set(READ_TOOLS.map((t) => t.function.name));
const PROPOSE_NAMES = new Set(PROPOSE_TOOLS.map((t) => t.function.name));

// Function-call bridge for a realtime voice model. The model decides WHEN to call
// a tool; this executes it with the SAME grounding + approval rules as the text
// assistant. READ tools run and return data; PROPOSE tools never execute — they
// persist an ai_proposals row and return its id, so approval still binds to the
// exact proposed action (voice can confirm low-risk ones; the UI shows the card).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { name?: string; args?: Record<string, unknown> };
  const name = b.name;
  const args = b.args ?? {};
  if (!name) return NextResponse.json({ error: "Missing tool name" }, { status: 400 });

  try {
    if (READ_NAMES.has(name)) {
      const data = await runReadTool(name, args);
      return NextResponse.json({ kind: "result", tool: name, data });
    }

    if (PROPOSE_NAMES.has(name)) {
      const built = await buildProposal(name, args);
      if (!built.proposal) return NextResponse.json({ kind: "info", data: built.toolResult ?? { error: "Could not build the proposal." } });
      const db = createAdminClient();
      const { data: saved } = await db
        .from("ai_proposals")
        .insert({ type: built.proposal.type, summary: built.proposal.summary, params: built.proposal.params, created_by: staff.id, status: "pending" })
        .select("id")
        .maybeSingle();
      if (saved?.id) built.proposal.id = saved.id;
      return NextResponse.json({ kind: "proposal", proposal: built.proposal });
    }

    return NextResponse.json({ error: `Unknown tool ${name}` }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}

// The tool catalogue a realtime session should declare (names + schemas).
export async function GET() {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ tools: [...READ_TOOLS, ...PROPOSE_TOOLS] });
}
