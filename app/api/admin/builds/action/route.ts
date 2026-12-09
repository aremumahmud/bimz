import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { runBuildAction, type Body } from "@/lib/admin/buildActions";

export const runtime = "nodejs";

// Staff actions on a custom-build request — logic lives in lib/admin/buildActions.ts (shared with the MCP server).
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  return runBuildAction(staff, b);
}
