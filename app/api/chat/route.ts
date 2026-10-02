import { NextResponse } from "next/server";
import { getChatbotConfig, buildSystemPrompt } from "@/lib/chatbot";
import { chat, textConfigured, type ChatMessage } from "@/lib/ai/textEngine";

export const runtime = "nodejs";
export const maxDuration = 45;

// Public website chatbot. Grounded in the admin-configured knowledge + tone.
export async function POST(req: Request) {
  if (!textConfigured()) return NextResponse.json({ reply: "Our chat assistant is offline right now — please email hello@bimzhair.com or call +1 (832) 359-9658." });
  const body = (await req.json().catch(() => ({}))) as { messages?: { role: string; content: string }[] };
  const config = await getChatbotConfig();
  if (!config.enabled) return NextResponse.json({ reply: "Chat is currently unavailable — please reach us at hello@bimzhair.com." });

  const history: ChatMessage[] = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-10)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  try {
    const res = await chat([{ role: "system", content: buildSystemPrompt(config) }, ...history], { temperature: 0.4, maxTokens: 400 });
    return NextResponse.json({ reply: res.content ?? "" });
  } catch {
    return NextResponse.json({ reply: "Sorry — I had trouble just then. You can always reach the studio at hello@bimzhair.com or +1 (832) 359-9658." });
  }
}
