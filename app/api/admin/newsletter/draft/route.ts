import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { draftNewsletter } from "@/lib/ai/actions";
import { textConfigured } from "@/lib/ai/textEngine";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!textConfigured()) return NextResponse.json({ error: "AI is not configured." }, { status: 200 });
  const b = (await req.json().catch(() => ({}))) as { topic?: string; tone?: string; notes?: string };
  if (!b.topic?.trim()) return NextResponse.json({ error: "Describe what the newsletter should be about." }, { status: 400 });
  try {
    const draft = await draftNewsletter({ topic: b.topic.trim(), tone: b.tone, notes: b.notes });
    return NextResponse.json(draft);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
