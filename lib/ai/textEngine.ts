import "server-only";

// Server-only text LLM via Alibaba DashScope's OpenAI-compatible chat endpoint
// (Qwen models). Reuses the existing DASHSCOPE/QWEN key. Supports JSON output and
// OpenAI-style tool/function calling (used by the admin AI assistant).

const KEY = process.env.DASHSCOPE_API_KEY || process.env.QWEN_API_KEY;
const MODEL = process.env.QWEN_TEXT_MODEL || "qwen-plus";
const BASE = (process.env.QWEN_TEXT_BASE || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1").replace(/\/$/, "");

/** A message staff can act on, instead of the provider's raw error. */
function friendlyError(status: number, raw: string): string {
  if (/Arrearage|overdue-payment/i.test(raw)) return "The AI is unavailable: the Alibaba Cloud (Qwen) account has an unpaid balance. Top up the account in the Alibaba Cloud console, then try again.";
  if (status === 401 || /InvalidApiKey|invalid.*api.?key/i.test(raw)) return "The AI is unavailable: the Qwen API key isn't valid. Check DASHSCOPE_API_KEY / QWEN_API_KEY.";
  if (status === 429 || /Throttling|rate.?limit/i.test(raw)) return "The AI is busy right now. Please try again in a minute.";
  if (status >= 500) return "The AI service is having trouble right now. Please try again shortly.";
  return `The AI request failed (HTTP ${status}). Please try again.`;
}

export function textConfigured(): boolean {
  return Boolean(KEY);
}

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
  name?: string;
};

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ChatResult = {
  content: string | null;
  toolCalls: ToolCall[];
  finishReason: string;
};

type Opts = { json?: boolean; tools?: ToolDef[]; temperature?: number; maxTokens?: number };

export async function chat(messages: ChatMessage[], opts: Opts = {}): Promise<ChatResult> {
  if (!KEY) throw new Error("Text LLM not configured — set DASHSCOPE_API_KEY / QWEN_API_KEY.");
  const body: Record<string, unknown> = {
    model: MODEL,
    messages,
    temperature: opts.temperature ?? 0.3,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };
  if (opts.tools?.length) body.tools = opts.tools;

  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    console.error(`[ai] Qwen text HTTP ${res.status}: ${raw.slice(0, 300)}`);
    throw new Error(friendlyError(res.status, raw));
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] }; finish_reason?: string }[];
  };
  const choice = json.choices?.[0];
  return {
    content: choice?.message?.content ?? null,
    toolCalls: choice?.message?.tool_calls ?? [],
    finishReason: choice?.finish_reason ?? "stop",
  };
}

/** Convenience: single-prompt call that returns parsed JSON (with a repair retry). */
export async function chatJSON<T>(system: string, user: string): Promise<T> {
  const r = await chat(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    { json: true },
  );
  const text = r.content ?? "{}";
  try {
    return JSON.parse(text) as T;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]) as T;
    throw new Error("LLM did not return valid JSON");
  }
}
