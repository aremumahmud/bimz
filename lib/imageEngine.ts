// Server-only wig image engine.
//
// Preferred: Alibaba DashScope (Model Studio) async text2image — set QWEN_API_KEY (or DASHSCOPE_API_KEY).
//   QWEN_API_KEY            your DashScope key
//   QWEN_IMAGE_MODEL        default: wan2.5-t2i-preview
//   DASHSCOPE_BASE          default: https://dashscope-intl.aliyuncs.com/api/v1
//   DASHSCOPE_WORKSPACE     optional workspace id
//
// Also supported: Google AI Studio (Gemini) — set GEMINI_API_KEY.
//   GEMINI_API_KEY          your Google AI Studio key
//   GEMINI_IMAGE_MODEL      default: gemini-2.5-flash-image  ("Nano Banana")
//
// Fallback: any OpenAI-compatible images endpoint —
//   IMAGE_ENGINE_BASE_URL   e.g. ".../v1"      (default: Lovable gateway)
//   IMAGE_ENGINE_API_KEY    provider key       (or LOVABLE_API_KEY)
//   IMAGE_ENGINE_MODEL      model id           (default: google/gemini-3-pro-image)
//
// (Only imported from the /api/render route handler — never bundled to the client.)

export type EngineResult = { ok: true; b64: string } | { ok: false; status: number; detail: string };

export function engineConfig() {
  // Qwen / Wan via Alibaba DashScope (Model Studio) — preferred when set.
  // Uses the async text2image task API (submit → poll), model default wan2.5-t2i-preview.
  const dashKey = process.env.DASHSCOPE_API_KEY || process.env.QWEN_API_KEY;
  const qwenModel = process.env.QWEN_IMAGE_MODEL || process.env.DASHSCOPE_IMAGE_MODEL || "wan2.5-t2i-preview";
  const qwenBase = (process.env.DASHSCOPE_BASE || "https://dashscope-intl.aliyuncs.com/api/v1").replace(/\/$/, "");
  const qwenEndpoint = qwenBase; // task API base
  const qwenWorkspace = process.env.DASHSCOPE_WORKSPACE || process.env.QWEN_WORKSPACE;

  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_STUDIO_KEY;
  const geminiModel = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

  const baseUrl = (process.env.IMAGE_ENGINE_BASE_URL || "https://ai.gateway.lovable.dev/v1").replace(/\/$/, "");
  const apiKey = process.env.IMAGE_ENGINE_API_KEY || process.env.LOVABLE_API_KEY;
  const model = process.env.IMAGE_ENGINE_MODEL || "google/gemini-3-pro-image";

  const provider = dashKey ? "qwen" : geminiKey ? "gemini" : apiKey ? "openai" : null;
  return { dashKey, qwenModel, qwenEndpoint, qwenWorkspace, geminiKey, geminiModel, baseUrl, apiKey, model, provider };
}

export function isConfigured(): boolean {
  const c = engineConfig();
  return Boolean(c.dashKey || c.geminiKey || c.apiKey);
}

function parseDataUrl(dataUrl: string): { mime: string; data: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/s);
  return m ? { mime: m[1], data: m[2] } : null;
}

/** Google AI Studio (Gemini) native image generation / editing. */
async function generateWithGemini(
  prompt: string,
  referenceDataUrl: string | undefined,
  key: string,
  model: string,
): Promise<EngineResult> {
  const parts: unknown[] = [{ text: prompt }];
  if (referenceDataUrl) {
    const ref = parseDataUrl(referenceDataUrl);
    if (ref) parts.push({ inline_data: { mime_type: ref.mime, data: ref.data } });
  }

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    });
  } catch (e) {
    return { ok: false, status: 502, detail: `Gemini unreachable: ${String(e)}` };
  }

  if (!res.ok) return { ok: false, status: res.status, detail: await res.text().catch(() => "") };

  const json = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { inlineData?: { data?: string }; inline_data?: { data?: string } }[] } }[];
    promptFeedback?: unknown;
  };
  const candParts = json.candidates?.[0]?.content?.parts ?? [];
  const imgPart = candParts.find((p) => p.inlineData?.data || p.inline_data?.data);
  const b64 = imgPart?.inlineData?.data || imgPart?.inline_data?.data;
  if (!b64) return { ok: false, status: 502, detail: "Gemini returned no image" };
  return { ok: true, b64 };
}

/** OpenAI-compatible images endpoint (Lovable gateway, OpenRouter, etc.). */
async function generateWithOpenAI(
  prompt: string,
  referenceDataUrl: string | undefined,
  baseUrl: string,
  apiKey: string,
  model: string,
): Promise<EngineResult> {
  const content: unknown[] = [{ type: "text", text: prompt }];
  if (referenceDataUrl) content.push({ type: "image_url", image_url: { url: referenceDataUrl } });

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content }], modalities: ["image", "text"] }),
    });
  } catch (e) {
    return { ok: false, status: 502, detail: `Engine unreachable: ${String(e)}` };
  }

  if (!res.ok) return { ok: false, status: res.status, detail: await res.text().catch(() => "") };
  const payload = (await res.json().catch(() => ({}))) as { data?: { b64_json?: string }[] };
  const b64 = payload.data?.[0]?.b64_json;
  if (!b64) return { ok: false, status: 502, detail: "Render returned no image" };
  return { ok: true, b64 };
}

// Doll/mannequin scene: keep the head clearly artificial but the HAIR hyper-real.
const REALISM_SUFFIX =
  "Photorealistic studio photograph, natural lighting, hyper-realistic hair with individual visible strands, " +
  "natural roots, soft flyaways and light-catching shine, realistic fabric texture, subtle depth of field, " +
  "fine film grain — the hair must look like real human hair (never plastic doll hair) while the display head " +
  "stays a smooth artificial mannequin form; the result should resemble a real camera product photograph.";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 90_000;

/** qwen-image-3.0 (and other image-3 variants) run on the sync multimodal-generation endpoint, not the async task API. */
function usesMultimodal(model: string): boolean {
  return /image-3/i.test(model);
}

/** Qwen-Image 3.0 via DashScope multimodal-generation (synchronous — returns an image URL immediately). */
async function generateWithQwenSync(
  prompt: string,
  referenceDataUrl: string | undefined,
  key: string,
  base: string,
  model: string,
  workspace?: string,
): Promise<EngineResult> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (workspace) headers["X-DashScope-WorkSpace"] = workspace;

  const content: unknown[] = [{ text: `${prompt}. ${REALISM_SUFFIX}` }];
  if (referenceDataUrl) content.push({ image: referenceDataUrl });

  let res: Response;
  try {
    res = await fetch(`${base}/services/aigc/multimodal-generation/generation`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        input: { messages: [{ role: "user", content }] },
        parameters: { prompt_extend: true },
      }),
    });
  } catch (e) {
    return { ok: false, status: 502, detail: `Qwen unreachable: ${String(e)}` };
  }
  if (!res.ok) return { ok: false, status: res.status, detail: await res.text().catch(() => "") };

  const json = (await res.json().catch(() => ({}))) as {
    output?: { choices?: { message?: { content?: ({ image?: string } | string)[] } }[] };
    message?: string;
  };
  let url: string | undefined;
  const parts = json.output?.choices?.[0]?.message?.content;
  if (Array.isArray(parts)) {
    for (const p of parts) if (p && typeof p === "object" && typeof p.image === "string") { url = p.image; break; }
  }
  if (!url) return { ok: false, status: 502, detail: json.message || "No image in response" };

  try {
    const img = await fetch(url);
    if (!img.ok) return { ok: false, status: 502, detail: "Could not fetch result image" };
    const buf = Buffer.from(await img.arrayBuffer());
    return { ok: true, b64: buf.toString("base64") };
  } catch (e) {
    return { ok: false, status: 502, detail: `Result fetch failed: ${String(e)}` };
  }
}

/**
 * Qwen/Wan image generation via DashScope's async text2image task API
 * (submit with X-DashScope-Async, then poll /tasks/{id} until SUCCEEDED).
 * Text-to-image only — the reference image is folded into the prompt.
 */
async function generateWithQwen(
  prompt: string,
  _referenceDataUrl: string | undefined,
  key: string,
  base: string,
  model: string,
  workspace?: string,
): Promise<EngineResult> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (workspace) headers["X-DashScope-WorkSpace"] = workspace;

  // 1) Submit the async task.
  let taskId: string;
  try {
    const res = await fetch(`${base}/services/aigc/text2image/image-synthesis`, {
      method: "POST",
      headers: { ...headers, "X-DashScope-Async": "enable" },
      body: JSON.stringify({
        model,
        input: { prompt: `${prompt}. ${REALISM_SUFFIX}` },
        parameters: { size: "1024*1024", n: 1 },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { output?: { task_id?: string }; message?: string };
    if (!res.ok || !body.output?.task_id) {
      return { ok: false, status: res.status || 502, detail: body.message || `Task submission failed (${res.status})` };
    }
    taskId = body.output.task_id;
  } catch (e) {
    return { ok: false, status: 502, detail: `Qwen unreachable: ${String(e)}` };
  }

  // 2) Poll until the task finishes.
  const started = Date.now();
  let url: string | undefined;
  while (Date.now() - started < POLL_TIMEOUT_MS) {
    let body: {
      output?: { task_status?: string; results?: { url?: string }[]; message?: string };
      message?: string;
    };
    try {
      const res = await fetch(`${base}/tasks/${taskId}`, { headers });
      body = (await res.json().catch(() => ({}))) as typeof body;
      if (!res.ok) return { ok: false, status: res.status, detail: body.message || "Task poll failed" };
    } catch (e) {
      return { ok: false, status: 502, detail: `Poll failed: ${String(e)}` };
    }

    const status = body.output?.task_status;
    if (status === "SUCCEEDED") {
      url = body.output?.results?.[0]?.url;
      if (!url) return { ok: false, status: 502, detail: "Task succeeded but returned no URL" };
      break;
    }
    if (status === "FAILED" || status === "UNKNOWN") {
      return { ok: false, status: 502, detail: `Image generation ${status}: ${body.output?.message || "unknown error"}` };
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
  if (!url) return { ok: false, status: 504, detail: "Timed out waiting for image generation" };

  // 3) Download the result (DashScope URLs expire in ~24h) and return base64.
  try {
    const img = await fetch(url);
    if (!img.ok) return { ok: false, status: 502, detail: "Could not fetch result image" };
    const buf = Buffer.from(await img.arrayBuffer());
    return { ok: true, b64: buf.toString("base64") };
  } catch (e) {
    return { ok: false, status: 502, detail: `Result fetch failed: ${String(e)}` };
  }
}

export async function generateWigImage(prompt: string, referenceDataUrl?: string): Promise<EngineResult> {
  const c = engineConfig();
  if (c.dashKey) {
    return usesMultimodal(c.qwenModel)
      ? generateWithQwenSync(prompt, referenceDataUrl, c.dashKey, c.qwenEndpoint, c.qwenModel, c.qwenWorkspace)
      : generateWithQwen(prompt, referenceDataUrl, c.dashKey, c.qwenEndpoint, c.qwenModel, c.qwenWorkspace);
  }
  if (c.geminiKey) return generateWithGemini(prompt, referenceDataUrl, c.geminiKey, c.geminiModel);
  if (c.apiKey) return generateWithOpenAI(prompt, referenceDataUrl, c.baseUrl, c.apiKey, c.model);
  return { ok: false, status: 501, detail: "Image engine is not configured" };
}
