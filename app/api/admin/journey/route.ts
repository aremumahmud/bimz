import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { runJourneyAction } from "@/lib/admin/journeyActions";

export const runtime = "nodejs";

// Staff-only journey actions — logic lives in lib/admin/journeyActions.ts (shared with the MCP server).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return runJourneyAction(staff, b, new URL(req.url).origin);
}
