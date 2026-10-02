import { useEffect, useRef, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Selections } from "@/lib/build";
import {
  baseImageFor,
  isBaseSpec,
  prewarmSpecs,
  renderKey,
  type RenderSpec,
} from "@/lib/render";

export interface RenderState {
  url: string;
  approved: boolean;
  isBase: boolean;
  pending: boolean;
  failed: boolean;
}

export function specOf(s: Selections): RenderSpec {
  return {
    skinTone: s.skinTone,
    texture: s.texture,
    lengthInches: s.lengthInches,
    colour: s.colour,
    highlights: s.highlights ?? "None",
  };
}

async function requestRender(spec: RenderSpec): Promise<{ image_url: string; approved: boolean }> {
  const res = await fetch("/api/public/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(spec),
  });
  if (!res.ok) throw new Error(`render ${res.status}`);
  const json = (await res.json()) as { image_url?: string; approved?: boolean };
  if (!json.image_url) throw new Error("no image");
  return { image_url: json.image_url, approved: json.approved ?? false };
}

/**
 * Live AI rendering of the current selection, with a cache in Lovable Cloud.
 * Cached combinations appear instantly; new ones render behind a shimmer and
 * crossfade in. A failure keeps the previous picture on screen.
 */
export function useLiveRender(s: Selections): RenderState {
  const spec = specOf(s);
  const key = renderKey(spec);

  const cache = useRef(new Map<string, { url: string; approved: boolean }>());
  const [state, setState] = useState<RenderState>({
    url: baseImageFor(s.skinTone),
    approved: true,
    isBase: true,
    pending: false,
    failed: false,
  });

  useEffect(() => {
    let cancelled = false;

    if (isBaseSpec(spec)) {
      setState({
        url: baseImageFor(spec.skinTone),
        approved: true,
        isBase: true,
        pending: false,
        failed: false,
      });
      return;
    }

    const hit = cache.current.get(key);
    if (hit) {
      setState({ url: hit.url, approved: hit.approved, isBase: false, pending: false, failed: false });
      return;
    }

    const timer = setTimeout(async () => {
      if (cancelled) return;
      setState((prev) => ({ ...prev, pending: true, failed: false }));
      try {
        const row = await supabase
          .from("renders")
          .select("image_url, approved")
          .eq("key", key)
          .maybeSingle();
        let result = row.data ? { image_url: row.data.image_url, approved: row.data.approved } : null;
        if (!result) result = await requestRender(spec);
        if (cancelled) return;
        cache.current.set(key, { url: result.image_url, approved: result.approved });
        setState({
          url: result.image_url,
          approved: result.approved,
          isBase: false,
          pending: false,
          failed: false,
        });
      } catch {
        if (cancelled) return;
        setState((prev) => ({ ...prev, pending: false, failed: true }));
      }
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state;
}

/** Warm the demo combinations once per browser session, quietly in the background. */
export function usePrewarm(): void {
  useEffect(() => {
    const flag = "bimz-prewarmed";
    if (typeof window === "undefined" || window.sessionStorage.getItem(flag)) return;
    window.sessionStorage.setItem(flag, "1");
    let stop = false;
    (async () => {
      for (const spec of prewarmSpecs) {
        if (stop) return;
        try {
          await requestRender(spec);
        } catch {
          /* a warm-up miss is harmless — it renders on demand instead */
        }
      }
    })();
    return () => {
      stop = true;
    };
  }, []);
}
