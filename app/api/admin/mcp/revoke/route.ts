import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { revokeAll } from "@/lib/mcp/auth";

export const runtime = "nodejs";

// Staff: sign every MCP assistant (Claude, ChatGPT…) out of your own account.
export async function POST() {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await revokeAll(staff.id);
  return NextResponse.json({ ok: true });
}
