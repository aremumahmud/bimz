import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { analyze } from "@/lib/ai/analyst";
import { textConfigured } from "@/lib/ai/textEngine";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!textConfigured()) return NextResponse.json({ error: "AI is not configured." }, { status: 200 });
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt?.trim()) return NextResponse.json({ error: "Empty prompt" }, { status: 400 });
  try {
    const result = await analyze(prompt.trim());
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
