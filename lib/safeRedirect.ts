/** Only same-site paths may be used as a post-login redirect (no open redirects).
 *  Resolves the path the way the browser will, then requires the same origin. */
export function safeNextPath(raw: string | null | undefined, origin: string, fallback = "/profile"): string {
  if (!raw || /[\u0000-\u001f\\]/.test(raw) || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  try {
    const u = new URL(raw, origin);
    if (u.origin !== new URL(origin).origin) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}
