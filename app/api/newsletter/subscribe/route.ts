import { NextResponse } from "next/server";
import { subscribe } from "@/lib/newsletter";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; name?: string; source?: string };
  if (!b.email) return NextResponse.json({ error: "Email required" }, { status: 400 });
  const r = await subscribe(b.email, b.name, b.source || "form");
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
