import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { runAssistant } from "@/lib/ai/assistant";
import { textConfigured, type ChatMessage } from "@/lib/ai/textEngine";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!textConfigured()) return NextResponse.json({ error: "AI is not configured." }, { status: 200 });

  let body: { messages?: { role: string; content: string }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const history: ChatMessage[] = (body.messages ?? [])
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  try {
    const reply = await runAssistant(history, staff.id);
    return NextResponse.json(reply);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
