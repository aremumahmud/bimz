import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { movePipelineCard, type MoveBody } from "@/lib/pipelineMove";

export const runtime = "nodejs";

/* Staff: move a pipeline card (drag-and-drop on the board). The rules and
   client emails live in lib/pipelineMove.ts, shared with Bimz AI. */
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as MoveBody;
  return movePipelineCard(staff, b);
}
