"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { isVoiceActive } from "@/lib/voiceActivity";

// Signs a user out after a period of inactivity (defence for the admin surface,
// which can read customer/medical data). No-op when signed out.
const IDLE_MS = 30 * 60 * 1000; // 30 minutes
const WARN_AFTER_HIDDEN_MS = IDLE_MS;

export default function IdleTimeout() {
  const { user, signOut } = useAuth();
  const last = useRef<number>(0);
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    if (!user) return;
    // Date.now is fine in the browser runtime.
    const now = () => Date.now();
    last.current = now();

    const bump = () => { last.current = now(); };
    const events: (keyof DocumentEventMap)[] = ["mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => document.addEventListener(e, bump, { passive: true }));

    const onVisibility = () => {
      // A live voice call is active use — never sign out for being hidden/backgrounded.
      if (isVoiceActive()) { hiddenAt.current = null; return; }
      if (document.hidden) hiddenAt.current = now();
      else if (hiddenAt.current && now() - hiddenAt.current > WARN_AFTER_HIDDEN_MS) {
        void signOut();
      } else {
        hiddenAt.current = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const id = window.setInterval(() => {
      // Pause the idle clock during a voice call — talking fires no input events,
      // so keep bumping the timestamp so the countdown resets fresh once it ends.
      if (isVoiceActive()) { last.current = now(); return; }
      if (now() - last.current >= IDLE_MS) void signOut();
    }, 30 * 1000);

    return () => {
      events.forEach((e) => document.removeEventListener(e, bump));
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(id);
    };
  }, [user, signOut]);

  return null;
}
