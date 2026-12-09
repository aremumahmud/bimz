// Per-IP rate limiting for public API routes, used by middleware.
//
// Primary: a shared counter in Supabase (public.hit_rate_limit, migration 0011),
// because Cloudflare spreads one visitor's requests across many isolates and the
// Workers Rate Limiting binding was seen not to refuse on preview versions.
// Fallback when the database can't be reached in 1.5s: the RL_STRICT /
// RL_GENERAL bindings (wrangler.jsonc) plus a small per-isolate window.
// Limits: strict 10/min, general 60/min, per IP per route group.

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

/** Shared fixed-window counter in Supabase (hit_rate_limit). null = unavailable. */
async function sharedAllow(key: string, limit: number): Promise<boolean | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/hit_rate_limit`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: service, authorization: `Bearer ${service}` },
      body: JSON.stringify({ p_key: key, p_limit: limit, p_window_seconds: 60 }),
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const v = await res.json();
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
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

/** Groups by tier and the route's first segment, so one busy form doesn't block another.
 *  `via` says which limiter answered (sent back as the x-bimz-rl header for diagnosis). */
export async function checkRequest(
  method: string,
  path: string,
  headers: Headers,
): Promise<{ allowed: boolean; via: "none" | "db" | "binding" | "memory" }> {
  const tier = rateLimitTier(method, path);
  if (!tier) return { allowed: true, via: "none" };
  const group = path.split("/").slice(0, 3).join("/");
  const key = `${group}:${clientIp(headers)}`;
  // 1) The shared Supabase counter is the source of truth (works the same on
  //    staging, live and locally). 2) If it can't be reached, fall back to the
  //    Cloudflare binding plus a per-isolate window, so the site never goes down
  //    because of the limiter.
  const shared = await sharedAllow(`${tier}:${key}`, FALLBACK_LIMIT[tier]);
  if (shared !== null) return { allowed: shared, via: "db" };
  const local = memoryAllow(`${tier}:${key}`, tier);
  const b = binding(tier);
  if (b) {
    try {
      const edge = (await b.limit({ key })).success;
      return { allowed: local && edge, via: "binding" };
    } catch {
      // Binding hiccup: the in-memory window still applies.
    }
  }
  return { allowed: local, via: "memory" };
}

export async function allowRequest(method: string, path: string, headers: Headers): Promise<boolean> {
  return (await checkRequest(method, path, headers)).allowed;
}
