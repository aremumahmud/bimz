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
};

const Ctx = createContext<SavedCtx | null>(null);
const GUEST_KEY = "bimz-saved-guest";

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const [supabase] = useState(() => createClient());
  const [saved, setSaved] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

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

  const toggle = useCallback(
    (slug: string) => {
      setSaved((prev) => {
        const on = prev.includes(slug);
        if (user) {
          if (on) void supabase.from("saved_items").delete().eq("user_id", user.id).eq("handle", slug);
          else void supabase.from("saved_items").upsert({ user_id: user.id, handle: slug }, { onConflict: "user_id,handle" });
        }
        return on ? prev.filter((s) => s !== slug) : [slug, ...prev];
      });
    },
    [user, supabase],
  );

  const remove = useCallback(
    (slug: string) => {
      setSaved((prev) => prev.filter((s) => s !== slug));
      if (user) void supabase.from("saved_items").delete().eq("user_id", user.id).eq("handle", slug);
    },
    [user, supabase],
  );

  const value = useMemo(() => ({ saved, ready, has, toggle, remove }), [saved, ready, has, toggle, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSaved() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSaved must be used within SavedProvider");
  return ctx;
}
