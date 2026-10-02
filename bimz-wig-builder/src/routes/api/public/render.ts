import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import {
  buildPrompt,
  baseImageFor,
  fileNameFor,
  isBaseSpec,
  renderKey,
  skinToneNames,
  type RenderSpec,
  type SkinTone,
} from "@/lib/render";

const Body = z.object({
  skinTone: z.enum(skinToneNames as [SkinTone, ...SkinTone[]]),

  texture: z.string().min(1).max(40),
  lengthInches: z.number().int().min(8).max(30),
  colour: z.string().min(1).max(40),
  highlights: z.enum(["None", "Subtle", "Balayage", "Money piece"]),
});

const BUCKET = "renders";

export const Route = createFileRoute("/api/public/render")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let spec: RenderSpec;
        try {
          spec = Body.parse(await request.json()) as RenderSpec;
        } catch {
          return Response.json({ error: "Invalid selection" }, { status: 400 });
        }

        const key = renderKey(spec);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Already rendered? Hand it back straight away.
        const existing = await supabaseAdmin
          .from("renders")
          .select("image_url, approved")
          .eq("key", key)
          .maybeSingle();
        if (existing.data) {
          return Response.json({ key, cached: true, ...existing.data });
        }

        // The four skin-tone base pictures are studio slots, not AI renders.
        if (isBaseSpec(spec)) {
          const url = baseImageFor(spec.skinTone);
          const row = await supabaseAdmin
            .from("renders")
            .insert({ key, image_url: url, approved: true })
            .select("image_url, approved")
            .maybeSingle();
          return Response.json({ key, cached: false, image_url: url, approved: row.data?.approved ?? true });
        }

        // Feed the matching skin-tone base picture in as the reference image.
        const baseUrl = new URL(baseImageFor(spec.skinTone), request.url);
        const baseRes = await fetch(baseUrl);
        if (!baseRes.ok) return Response.json({ error: "Base image missing" }, { status: 500 });
        const baseBytes = new Uint8Array(await baseRes.arrayBuffer());
        let binary = "";
        for (const b of baseBytes) binary += String.fromCharCode(b);
        const baseData = `data:image/jpeg;base64,${btoa(binary)}`;

        const { generateWigImage } = await import("@/lib/image-engine.server");
        const ai = await generateWigImage(buildPrompt(spec), baseData);
        if (!ai.ok) return Response.json({ error: "Render failed", detail: ai.detail }, { status: ai.status });
        const b64 = ai.b64;

        const raw = atob(b64);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);

        const file = fileNameFor(key);
        const upload = await supabaseAdmin.storage
          .from(BUCKET)
          .upload(file, bytes, { contentType: "image/png", upsert: true });
        if (upload.error) return Response.json({ error: "Could not store render" }, { status: 500 });

        const imageUrl = `/api/public/render-image/${file}`;
        const inserted = await supabaseAdmin
          .from("renders")
          .upsert({ key, image_url: imageUrl, approved: false }, { onConflict: "key" })
          .select("image_url, approved")
          .maybeSingle();

        return Response.json({
          key,
          cached: false,
          image_url: inserted.data?.image_url ?? imageUrl,
          approved: inserted.data?.approved ?? false,
        });
      },
    },
  },
});
