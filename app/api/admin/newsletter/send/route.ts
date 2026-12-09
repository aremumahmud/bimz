import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { sendCampaign } from "@/lib/newsletter";
import { emailConfigured } from "@/lib/email/resend";
import { siteUrl } from "@/lib/journey/notify";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!emailConfigured()) return NextResponse.json({ error: "Email isn't configured yet — set RESEND_API_KEY." }, { status: 400 });
  const b = (await req.json().catch(() => ({}))) as { subject?: string; html?: string };
  if (!b.subject?.trim() || !b.html?.trim()) return NextResponse.json({ error: "Subject and body are required." }, { status: 400 });
  try {
    const result = await sendCampaign({ subject: b.subject.trim(), html: b.html, baseUrl: siteUrl(), createdBy: staff.id });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
