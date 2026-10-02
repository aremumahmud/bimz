import { NextResponse } from "next/server";
import { getChatbotConfig } from "@/lib/chatbot";

export const runtime = "nodejs";
export const revalidate = 60;

// Public config for the widget — FAQs + greeting + enabled. Tone/knowledge stay server-side.
export async function GET() {
  const c = await getChatbotConfig();
  return NextResponse.json({ enabled: c.enabled, greeting: c.greeting, faqs: c.faqs });
}
