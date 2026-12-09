// Per-IP rate limiting for public API routes, used by middleware.
//
// On Cloudflare it uses the Workers Rate Limiting bindings declared in
// wrangler.jsonc (RL_STRICT: 10/min, RL_GENERAL: 60/min), which count across the
// whole edge location. Elsewhere (local dev, or if the binding is missing) it
// falls back to a small in-memory window per isolate, so it never fails open
// silently and never blocks the site because of a config problem.

type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };
type Tier = "strict" | "general";

const RULES: { tier: Tier; test: (path: string) => boolean }[] = [
  // Paid AI and image generation
  { tier: "strict", test: (p) => p.startsWith("/api/chat") || p.startsWith("/api/render") },
  // Public forms that email staff, create bookings or store uploads
  {
    tier: "strict",
    test: (p) =>
      /^\/api\/(booking|intake|consent|newsletter|builds|review|prepare|aftercare|quote|journey|checkout)(\/|$)/.test(p),
  },
  // Sign-in for Claude / ChatGPT connectors
  { tier: "general", test: (p) => p.startsWith("/api/mcp/oauth/") },
  // The MCP endpoint itself (authenticated, but cap runaway loops)
  { tier: "general", test: (p) => p === "/api/mcp" },
];

// Never rate-limited: signed webhooks, the cron tick, and staff-only admin APIs.
const EXEMPT = /^\/api\/(webhooks|cron|admin)(\/|$)/;

const FALLBACK_LIMIT: Record<Tier, number> = { strict: 10, general: 60 };
const WINDOW_MS = 60_000;
const memory = new Map<string, { start: number; count: number }>();

function binding(tier: Tier): Limiter | null {
  const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[
    Symbol.for("__cloudflare-context__")
  ];
  const b = ctx?.env?.[tier === "strict" ? "RL_STRICT" : "RL_GENERAL"] as Limiter | undefined;
  return b && typeof b.limit === "function" ? b : null;
}

function memoryAllow(key: string, tier: Tier): boolean {
  const now = Date.now();
  const hit = memory.get(key);
  if (!hit || now - hit.start > WINDOW_MS) {
    if (memory.size > 5000) memory.clear();
    memory.set(key, { start: now, count: 1 });
    return true;
  }
  hit.count++;
  return hit.count <= FALLBACK_LIMIT[tier];
}

export function rateLimitTier(method: string, path: string): Tier | null {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;
  if (!path.startsWith("/api/") || EXEMPT.test(path)) return null;
  return RULES.find((r) => r.test(path))?.tier ?? null;
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}

/** true = allowed. Groups by tier and the route's first segment, so one busy form doesn't block another. */
export async function allowRequest(method: string, path: string, headers: Headers): Promise<boolean> {
  const tier = rateLimitTier(method, path);
  if (!tier) return true;
  const group = path.split("/").slice(0, 3).join("/");
  const key = `${group}:${clientIp(headers)}`;
  const b = binding(tier);
  if (b) {
    try {
      return (await b.limit({ key })).success;
    } catch {
      // Binding hiccup: fall through to the in-memory window rather than failing open.
    }
  }
  return memoryAllow(`${tier}:${key}`, tier);
}
