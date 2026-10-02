// Single swap point for the wig image engine.
// Default: Lovable AI Gateway (no settings needed).
// To move to your own provider key, set these server secrets:
//   IMAGE_ENGINE_BASE_URL  e.g. an OpenAI-compatible images endpoint base (".../v1")
//   IMAGE_ENGINE_API_KEY   your provider key
//   IMAGE_ENGINE_MODEL     the provider's model id
// Nothing else in the app needs to change.

export type EngineResult =
  | { ok: true; b64: string }
  | { ok: false; status: number; detail: string };

export function engineConfig() {
  const baseUrl = process.env["IMAGE_ENGINE_BASE_URL"] || "https://ai.gateway.lovable.dev/v1";
  const apiKey = process.env["IMAGE_ENGINE_API_KEY"] || process.env["LOVABLE_API_KEY"];
  const model = process.env["IMAGE_ENGINE_MODEL"] || "google/gemini-3-pro-image";
  return { baseUrl: baseUrl.replace(/\/$/, ""), apiKey, model };
}

export async function generateWigImage(prompt: string, referenceDataUrl: string): Promise<EngineResult> {
  const { baseUrl, apiKey, model } = engineConfig();
  if (!apiKey) return { ok: false, status: 500, detail: "Image engine is not configured" };

  const res = await fetch(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: referenceDataUrl } },
          ],
        },
      ],
      modalities: ["image", "text"],
    }),
  });

  if (!res.ok) return { ok: false, status: res.status, detail: await res.text().catch(() => "") };
  const payload = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = payload.data?.[0]?.b64_json;
  if (!b64) return { ok: false, status: 502, detail: "Render returned no image" };
  return { ok: true, b64 };
}
