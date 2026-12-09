import { getChatbotConfig, DEFAULT_TONE, DEFAULT_GREETING, DEFAULT_KNOWLEDGE, DEFAULT_FAQS } from "@/lib/chatbot";
import { textConfigured } from "@/lib/ai/textEngine";
import ChatbotSettings from "@/components/admin/ChatbotSettings";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function ChatbotPage() {
  await requireStaff();
  const config = await getChatbotConfig();
  return (
    <div className="adm-page adm-chatbot">
      <header className="adm-head">
        <h1>Website chatbot</h1>
        <p>The FAQ + AI assistant in the bottom-right of the site. Edit on the left, preview on the right.</p>
      </header>
      {!textConfigured() ? (
        <div className="adm-card"><p className="adm-empty">Heads up: the AI text engine isn&apos;t configured, so live chat replies are offline. The FAQ tab still works.</p></div>
      ) : null}
      <ChatbotSettings
        config={config}
        defaults={{ tone: DEFAULT_TONE, greeting: DEFAULT_GREETING, knowledge: DEFAULT_KNOWLEDGE, faqs: DEFAULT_FAQS }}
      />
    </div>
  );
}
