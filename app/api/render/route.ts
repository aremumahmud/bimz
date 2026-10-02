import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { engineConfig, generateWigImage, isConfigured } from "@/lib/imageEngine";
import {
  editPrompt,
  scenePrompt,
  fileNameFor,
  isBaseSpec,
  renderKey,
  type RenderSpec,
} from "@/lib/wigRenderPrompt";

export const runtime = "nodejs";

const CACHE_DIR = path.join(process.cwd(), ".render-cache");

function valid(b: unknown): b is RenderSpec {
  if (!b || typeof b !== "object") return false;
  const s = b as Record<string, unknown>;
  return (
    typeof s.skinTone === "string" &&
    typeof s.texture === "string" &&
    typeof s.lengthInches === "number" &&
    s.lengthInches >= 8 &&
    s.lengthInches <= 30 &&
    typeof s.colour === "string" &&
    typeof s.highlights === "string"
  );
}

function toneSlug(tone: string) {
  return tone.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
}

async function readCache(file: string): Promise<string | null> {
  try {
    const buf = await fs.readFile(path.join(CACHE_DIR, file));
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function writeCache(file: string, b64: string) {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(CACHE_DIR, file), Buffer.from(b64, "base64"));
  } catch {
    /* cache write is best-effort */
  }
}

/** A pre-shot mannequin base photo, if one exists in public/wigs/. Used as the edit reference. */
async function referenceFor(spec: RenderSpec): Promise<string | undefined> {
  const p = path.join(process.cwd(), "public", "wigs", `base_tone_${toneSlug(spec.skinTone)}.jpg`);
  try {
    const buf = await fs.readFile(p);
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  if (!isConfigured()) {
    return NextResponse.json({ configured: false }, { status: 200 });
  }

  let spec: RenderSpec;
  try {
    const body = await req.json();
    if (!valid(body)) return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
    spec = body as RenderSpec;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const key = renderKey(spec);
  const file = fileNameFor(key);

  // Serve from disk cache if we've rendered this exact spec before.
  const cached = await readCache(file);
  if (cached) return NextResponse.json({ image: cached, cached: true, key });

  const reference = await referenceFor(spec);
  const prompt = reference && !isBaseSpec(spec) ? editPrompt(spec) : scenePrompt(spec);

  const cfg = engineConfig();
  const ai = await generateWigImage(prompt, reference);
  if (!ai.ok) {
    return NextResponse.json(
      {
        error: "Render failed",
        detail: ai.detail,
        provider: cfg.provider,
        model: cfg.provider === "qwen" ? cfg.qwenModel : cfg.provider === "gemini" ? cfg.geminiModel : cfg.model,
      },
      { status: ai.status },
    );
  }

  await writeCache(file, ai.b64);
  return NextResponse.json({ image: `data:image/png;base64,${ai.b64}`, cached: false, key });
}
