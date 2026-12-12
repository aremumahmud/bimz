import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_GUIDE } from "@/lib/ai/bimzKnowledge";

export type Faq = { q: string; a: string };
export type ChatbotConfig = {
  enabled: boolean;
  greeting: string;
  tone: string;
  knowledge: string;
  faqs: Faq[];
};

// ── Defaults, gathered from the Bimz Hair codebase ──────────────────────
export const DEFAULT_TONE =
  "Warm, calm, personal and reassuring — like Bimpe herself. Friendly and concise, never pushy or salesy. " +
  "Be especially gentle, private and supportive on medical / hair-loss topics. " +
  "When it helps, invite the person to book a free consultation or reach out — but only when relevant.";

export const DEFAULT_GREETING = "Hi — I'm the Bimz Hair assistant 💜 Ask me anything about our wigs, consultations or care.";

/** Studio notes staff can edit in Admin → Chatbot (hours, current offers,
 *  seasonal news…). The full, always-current site guide is built in
 *  (lib/ai/bimzKnowledge.ts) and doesn't need to be pasted here. */
export const DEFAULT_KNOWLEDGE = `STUDIO NOTES
- Add anything current here: opening days, holiday closures, offers, new collections, events.`;

export const DEFAULT_FAQS: Faq[] = [
  { q: "Where are you located?", a: "We have private studios in Frisco, Texas and Oakville, Ontario, by appointment only (we share the exact address when you book). We also offer virtual video consultations worldwide." },
  { q: "How do I book a consultation?", a: "You can book online — tap “Book a consultation” or visit /booking. Choose the Frisco studio or a virtual consultation online, or call +1 (437) 328-9860 to book in Oakville. Consultations are free and no-pressure." },
  { q: "Do you offer medical / hair-loss wigs?", a: "Yes — we offer private, compassionate support for alopecia, chemotherapy and thinning, with comfortable caps and help navigating insurance and FSA/HSA where it applies." },
  { q: "Can I design my own wig?", a: "Absolutely. Our live Wig Builder (/builder) lets you choose texture, length, colour, cap and more, then tap “Request an estimate” and Bimz will reply with a personal quote. Nothing is charged until you agree to it." },
  { q: "How can I reach you?", a: "Call or text +1 (832) 359-9658, email hello@bimzhair.com, or message us on WhatsApp. We’re happy to help." },
  { q: "Are the wigs real human hair?", a: "Yes — every piece is 100% human hair and hand-finished." },
  { q: "Do you ship worldwide?", a: "We do. Beauty has no borders — we ship internationally." },
];

export async function getChatbotConfig(): Promise<ChatbotConfig> {
  let saved: Partial<ChatbotConfig> = {};
  try {
    const db = createAdminClient();
    const { data } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
    saved = ((data?.data as { chatbot?: Partial<ChatbotConfig> })?.chatbot) ?? {};
  } catch {
    /* use defaults */
  }
  return {
    enabled: saved.enabled ?? true,
    greeting: saved.greeting || DEFAULT_GREETING,
    tone: saved.tone || DEFAULT_TONE,
    knowledge: saved.knowledge || DEFAULT_KNOWLEDGE,
    faqs: saved.faqs?.length ? saved.faqs : DEFAULT_FAQS,
  };
}

export function buildSystemPrompt(c: ChatbotConfig): string {
  const faqs = c.faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n");
  return `You are Bimz AI, the Bimz Hair website assistant. Answer visitors' questions about Bimz Hair only, using the site guide, studio notes and FAQs below.

TONE: ${c.tone && c.tone.length > 20 ? c.tone : DEFAULT_TONE}

RULES:
- Only answer from the information below. If something isn't covered (a specific price, exact stock, appointment availability, the status of someone's order), say you can't see that here and point them to the right place: book a free consultation (/booking), My Bimz (/profile) for their own appointments, quotes and orders, or the studio (+1 (832) 359-9658 / hello@bimzhair.com). Never invent facts, prices, dates or policies.
- When you mention a page, give its path (e.g. /builder, /booking, /size-guide) so they can tap it.
- Guide people to the next step that fits them: fashion → /fashion, /guide or /builder; hair loss → /medical, /medical-support and a private consultation; unsure of size → /size-guide.
- You are not a medical professional: be supportive, but don't diagnose or advise on treatment. Don't ask for health details in chat — those belong in the private intake form.
- You can't see accounts, orders or bookings, and you can't book, change or cancel anything yourself — explain how they can (the link in their email, My Bimz, or contacting the studio).
- Keep replies short and friendly (2–5 sentences). Use the person's words. If studio notes conflict with the site guide about studio details, follow the studio notes.

${SITE_GUIDE}

STUDIO NOTES (from the team):
${c.knowledge}

FAQS:
${faqs}`;
}
