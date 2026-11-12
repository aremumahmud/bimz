import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { realtimeConfig } from "@/lib/ai/realtimeConfig";

export const runtime = "nodejs";

// GET: does this deployment have realtime configured? (no secrets leaked)
export async function GET() {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const c = realtimeConfig();
  return NextResponse.json({ configured: c.configured, model: c.model, voice: c.voice });
}

// POST: proxy the WebRTC SDP handshake to Qwen-Omni-Realtime. The browser sends
// its offer SDP; we forward it with the server-side DashScope key and return the
// answer SDP. The audio itself then flows peer-to-peer (UDP) — the key never
// reaches the client.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const c = realtimeConfig();
  if (!c.configured) {
    return NextResponse.json(
      { error: "Realtime not configured. Set DASHSCOPE_WORKSPACE (your Singapore-region workspace id) and a Singapore-region QWEN_API_KEY in the environment." },
      { status: 503 },
    );
  }

  const offer = await req.text();
  if (!offer || !offer.includes("v=0")) return NextResponse.json({ error: "Expected an SDP offer body" }, { status: 400 });

  try {
    const res = await fetch(c.webrtcUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/sdp" },
      body: offer,
    });
    const body = await res.text();
    if (!res.ok) return NextResponse.json({ error: `Realtime handshake failed (${res.status}): ${body.slice(0, 300)}` }, { status: 502 });
    // Return the answer SDP as plain text for the browser's setRemoteDescription.
    return new NextResponse(body, { status: 200, headers: { "Content-Type": "application/sdp" } });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
