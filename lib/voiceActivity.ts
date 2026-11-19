// Tracks whether a BIMZ voice call is live. A voice call is real activity, but the
// user is talking — not clicking or typing — so the idle-timeout would otherwise see
// "no activity" and sign them out mid-conversation. While a call is active the idle
// clock is paused. Reference-counted so overlapping/fallback sessions are safe, and
// SSR-safe (module state only read in the browser).
let active = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) {
    try { fn(); } catch { /* a listener throwing must not break the others */ }
  }
}

/** Mark a voice call as active; call the returned function exactly once when it ends. */
export function beginVoiceActivity(): () => void {
  active += 1;
  emit();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    active = Math.max(0, active - 1);
    emit();
  };
}

export function isVoiceActive(): boolean {
  return active > 0;
}

export function subscribeVoiceActivity(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
