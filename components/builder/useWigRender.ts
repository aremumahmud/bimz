"use client";

import { useEffect, useRef, useState } from "react";
import type { Selections } from "@/lib/wigBuilderLegacy";
import { renderKey, specOf } from "@/lib/wigRenderPrompt";

export interface RenderState {
  url: string | null; // rendered image (data URL) or null → use the SVG fallback
  pending: boolean;
  configured: boolean; // false when no image engine key is set → stay on SVG
  failed: boolean;
}

/**
 * Live LLM rendering of the current selection. Debounced; results cached in
 * memory by spec key. While a new spec renders, the previous image stays put
 * (or the SVG shows). If the engine isn't configured, it quietly stays on SVG.
 */
export function useWigRender(s: Selections): RenderState {
  const spec = specOf(s);
  const key = renderKey(spec);
  const cache = useRef(new Map<string, string>());
  const configuredRef = useRef(true);

  const [state, setState] = useState<RenderState>({ url: null, pending: false, configured: true, failed: false });

  useEffect(() => {
    if (!configuredRef.current) return; // engine known-unconfigured: don't keep trying

    const hit = cache.current.get(key);
    if (hit) {
      setState({ url: hit, pending: false, configured: true, failed: false });
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setState((prev) => ({ ...prev, pending: true, failed: false }));
      try {
        const res = await fetch("/api/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(spec),
        });
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (json.configured === false) {
          configuredRef.current = false;
          setState({ url: null, pending: false, configured: false, failed: false });
          return;
        }
        if (!res.ok || !json.image) {
          setState((prev) => ({ ...prev, pending: false, failed: true }));
          return;
        }
        cache.current.set(key, json.image);
        setState({ url: json.image, pending: false, configured: true, failed: false });
      } catch {
        if (!cancelled) setState((prev) => ({ ...prev, pending: false, failed: true }));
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
