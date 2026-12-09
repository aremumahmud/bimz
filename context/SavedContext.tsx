"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";

type SavedCtx = {
  saved: string[];
  ready: boolean;
  has: (slug: string) => boolean;
  toggle: (slug: string) => void;
  remove: (slug: string) => void;
  /** Last save/remove that failed to reach the account (cleared on the next action). */
  error: string | null;
};

/* A guest who taps the heart is asked to sign in; the piece is remembered
   here and saved automatically once they're signed in (also across the
   email-confirmation tab). Expires after a day. */
const PENDING_KEY = "bimz-save-pending";
export function rememberPendingSave(slug: string) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ slug, at: Date.now() }));
  } catch {
    /* ignore */
  }
}
function takePendingSave(): string | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { slug?: string; at?: number };
    if (!p.slug || !p.at || Date.now() - p.at > 24 * 60 * 60 * 1000) return null;
    return p.slug;
  } catch {
    return null;
  }
}

const Ctx = createContext<SavedCtx | null>(null);
const GUEST_KEY = "bimz-saved-guest";

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const [supabase] = useState(() => createClient());
  const [saved, setSaved] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load on auth settle: from Supabase for accounts, localStorage for guests.
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    setReady(false);
    (async () => {
      if (user) {
        const { data } = await supabase
          .from("saved_items")
          .select("handle, created_at")
          .order("created_at", { ascending: false });
        let handles = (data ?? []).map((r) => r.handle as string);
        // Migrate any guest saves up on first sign-in.
        if (handles.length === 0) {
          try {
            const raw = localStorage.getItem(GUEST_KEY);
            const guest: string[] = raw ? JSON.parse(raw) : [];
            if (guest.length) {
              await supabase.from("saved_items").upsert(
                guest.map((handle) => ({ user_id: user.id, handle })),
                { onConflict: "user_id,handle" },
              );
              handles = guest;
              localStorage.removeItem(GUEST_KEY);
            }
          } catch {
            /* ignore */
          }
        }
        // A heart tapped before signing in: save it now.
        const pending = takePendingSave();
        if (pending && !handles.includes(pending)) {
          const { error: e } = await supabase.from("saved_items").upsert({ user_id: user.id, handle: pending }, { onConflict: "user_id,handle" });
          if (!e) handles = [pending, ...handles];
        }
        if (!active) return;
        setSaved(handles);
        setReady(true);
      } else {
        let guest: string[] = [];
        try {
          const raw = localStorage.getItem(GUEST_KEY);
          if (raw) guest = JSON.parse(raw);
        } catch {
          /* ignore */
        }
        if (!active) return;
        setSaved(guest);
        setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, supabase]);

  // Guests persist to localStorage.
  useEffect(() => {
    if (!ready || user) return;
    try {
      localStorage.setItem(GUEST_KEY, JSON.stringify(saved));
    } catch {
      /* ignore */
    }
  }, [saved, ready, user]);

  const has = useCallback((slug: string) => saved.includes(slug), [saved]);

  // Optimistic, then confirmed: if the account save fails, the heart is undone and an error is shown.
  const toggle = useCallback(
    (slug: string) => {
      const on = saved.includes(slug);
      setError(null);
      setSaved((prev) => (on ? prev.filter((s) => s !== slug) : [slug, ...prev.filter((s) => s !== slug)]));
      if (!user) return; // guests persist to localStorage (effect above)
      void (async () => {
        const { error: e } = on
          ? await supabase.from("saved_items").delete().eq("user_id", user.id).eq("handle", slug)
          : await supabase.from("saved_items").upsert({ user_id: user.id, handle: slug }, { onConflict: "user_id,handle" });
        if (e) {
          setSaved((prev) => (on ? [slug, ...prev.filter((s) => s !== slug)] : prev.filter((s) => s !== slug)));
          setError(on ? "We couldn't remove that piece just now. Please try again." : "We couldn't save that piece just now. Please try again.");
        }
      })();
    },
    [saved, user, supabase],
  );

  const remove = useCallback(
    (slug: string) => {
      setError(null);
      setSaved((prev) => prev.filter((s) => s !== slug));
      if (!user) return;
      void (async () => {
        const { error: e } = await supabase.from("saved_items").delete().eq("user_id", user.id).eq("handle", slug);
        if (e) {
          setSaved((prev) => [slug, ...prev.filter((s) => s !== slug)]);
          setError("We couldn't remove that piece just now. Please try again.");
        }
      })();
    },
    [user, supabase],
  );

  const value = useMemo(() => ({ saved, ready, has, toggle, remove, error }), [saved, ready, has, toggle, remove, error]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSaved() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSaved must be used within SavedProvider");
  return ctx;
}
