import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { StaffUser } from "@/lib/authz";

/* OAuth 2.1 for the Bimz admin MCP server (Claude, ChatGPT and other MCP
   clients). Stateless: client ids, authorization codes and tokens are signed
   (HMAC) rather than stored, so no database tables are needed.
   - Public clients only (PKCE S256 required), dynamic client registration.
   - Every request re-checks that the user is still staff/admin, so removing
     someone's staff role cuts their access immediately.
   - "Sign out everywhere" bumps a per-user revocation time in settings. */

// A dedicated secret is required (no fallback to other secrets). Fails closed when missing.
const secret = () => {
  const s = process.env.MCP_SECRET || "";
  return s.length >= 32 ? s : "";
};
export const mcpConfigured = () => Boolean(secret());
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const now = () => Math.floor(Date.now() / 1000);

export const ACCESS_TTL = 60 * 60; // 1 hour
export const REFRESH_TTL = 60 * 60 * 24 * 30; // 30 days
export const CODE_TTL = 5 * 60; // 5 minutes
export const SCOPE = "bimz.admin";

type Kind = "client" | "code" | "at" | "rt" | "confirm" | "csrf";

function sign(kind: Kind, payload: Record<string, unknown>): string {
  const body = b64(JSON.stringify({ k: kind, ...payload }));
  const sig = createHmac("sha256", secret()).update(`mcp.${body}`).digest("base64url");
  return `${body}.${sig}`;
}

function verify<T extends Record<string, unknown>>(kind: Kind, token: string): (T & { k: Kind }) | null {
  if (!token || !secret()) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(createHmac("sha256", secret()).update(`mcp.${body}`).digest("base64url"));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { k: Kind; exp?: number };
    if (p.k !== kind) return null;
    if (typeof p.exp === "number" && p.exp < now()) return null;
    return p;
  } catch {
    return null;
  }
}

/* ---------------- clients (dynamic registration) ---------------- */

// Desktop/editor apps that receive OAuth callbacks on their own scheme.
const APP_SCHEMES = ["cursor:", "vscode:", "vscode-insiders:", "windsurf:", "claude:", "raycast:", "zed:"];
// Callback hosts of the assistants we expect; anything else gets a warning on the consent screen.
const KNOWN_HOSTS = ["claude.ai", "claude.com", "chatgpt.com", "chat.openai.com", "platform.openai.com"];
export function redirectTrust(uri: string): { host: string; known: boolean } {
  try {
    const u = new URL(uri);
    const host = u.host || u.protocol.replace(":", "");
    const known = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) || APP_SCHEMES.includes(u.protocol) || KNOWN_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
    return { host, known };
  } catch {
    return { host: uri, known: false };
  }
}

export function validRedirect(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    // Loopback for desktop/CLI clients; custom app schemes (e.g. cursor://) too.
    if (u.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return APP_SCHEMES.includes(u.protocol);
  } catch {
    return false;
  }
}

export function registerClient(redirectUris: string[], name: string | null): string {
  return sign("client", { r: redirectUris, n: (name || "MCP client").slice(0, 80), iat: now() });
}

export function readClient(clientId: string): { redirectUris: string[]; name: string } | null {
  const c = verify<{ r: string[]; n: string }>("client", clientId);
  return c && Array.isArray(c.r) ? { redirectUris: c.r, name: c.n } : null;
}

/* ---------------- authorization codes ---------------- */

export function issueCode(o: { clientId: string; userId: string; redirectUri: string; challenge: string; scope: string }): string {
  return sign("code", { c: hash(o.clientId), u: o.userId, r: o.redirectUri, ch: o.challenge, s: o.scope, n: randomBytes(8).toString("hex"), iat: now(), exp: now() + CODE_TTL });
}

export function redeemCode(code: string, o: { clientId: string; redirectUri: string; verifier: string }): { userId: string; scope: string; iat: number } | null {
  const c = verify<{ c: string; u: string; r: string; ch: string; s: string; iat: number }>("code", code);
  if (!c) return null;
  if (c.c !== hash(o.clientId) || c.r !== o.redirectUri) return null;
  if (!o.verifier || o.verifier.length < 43 || o.verifier.length > 128) return null;
  if (b64(createHash("sha256").update(o.verifier).digest()) !== c.ch) return null;
  return { userId: c.u, scope: c.s, iat: c.iat ?? 0 };
}

/* ---------------- tokens ---------------- */

/** `aud` binds tokens to the site that issued them; `origAuth` caps a connection at 30 days from sign-in. */
export function issueTokens(userId: string, clientId: string, aud: string, origAuth = now()) {
  const iat = now();
  return {
    access_token: sign("at", { u: userId, c: hash(clientId), aud, iat, exp: iat + ACCESS_TTL }),
    refresh_token: sign("rt", { u: userId, c: hash(clientId), aud, iat, o: origAuth, exp: Math.min(iat + REFRESH_TTL, origAuth + REFRESH_TTL), n: randomBytes(8).toString("hex") }),
    token_type: "Bearer",
    expires_in: ACCESS_TTL,
    scope: SCOPE,
  };
}

export function readRefresh(token: string, clientId: string, aud: string): { userId: string; iat: number; origAuth: number } | null {
  const t = verify<{ u: string; c: string; iat: number; o?: number; aud?: string }>("rt", token);
  if (!t || t.c !== hash(clientId) || t.aud !== aud) return null;
  const origAuth = t.o ?? t.iat;
  if (now() - origAuth > REFRESH_TTL) return null;
  return { userId: t.u, iat: t.iat, origAuth };
}

function hash(v: string) {
  return createHash("sha256").update(v).digest("base64url").slice(0, 22);
}

/* ---------------- who is calling ---------------- */

/** The staff member behind a token (or null), re-checking role and revocation. */
export async function staffForUser(userId: string, issuedAt: number): Promise<StaffUser | null> {
  const db = createAdminClient();
  const [{ data: prof }, { data: settings }] = await Promise.all([
    db.from("profiles").select("role, email").eq("id", userId).maybeSingle(),
    db.from("settings").select("data").eq("id", 1).maybeSingle(),
  ]);
  const role = prof?.role;
  if (role !== "staff" && role !== "admin") return null;
  const revoked = ((settings?.data as { mcp?: { revokedBefore?: Record<string, number> } } | null)?.mcp?.revokedBefore ?? {})[userId];
  if (revoked && issuedAt <= revoked) return null;
  let email = (prof?.email as string) ?? null;
  try {
    const { data } = await db.auth.admin.getUserById(userId);
    email = data.user?.email ?? email;
  } catch {
    /* keep profile email */
  }
  return { id: userId, email, role };
}

export async function staffFromBearer(header: string | null, aud: string): Promise<StaffUser | null> {
  const m = /^Bearer\s+(.+)$/i.exec(header || "");
  if (!m) return null;
  const t = verify<{ u: string; iat: number; aud?: string }>("at", m[1].trim());
  if (!t || t.aud !== aud) return null;
  return staffForUser(t.u, t.iat);
}

/** Sign a staff member out of every MCP client (tokens issued before now stop working). */
export async function revokeAll(userId: string): Promise<void> {
  const db = createAdminClient();
  const { data } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
  const cur = (data?.data ?? {}) as Record<string, unknown> & { mcp?: { revokedBefore?: Record<string, number> } };
  const next = { ...cur, mcp: { ...(cur.mcp ?? {}), revokedBefore: { ...(cur.mcp?.revokedBefore ?? {}), [userId]: now() } } };
  await db.from("settings").upsert({ id: 1, data: next });
}

/** The public base URL clients reached us on (issuer must match what they used). */
export function baseUrlFrom(req: Request): string {
  return new URL(req.url).origin.replace(/\/$/, "");
}

export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS, DELETE",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};

/* ---------------- confirmations & CSRF ---------------- */

const canon = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v;
const argsHash = (args: Record<string, unknown>) => {
  const { confirm: _c, confirm_token: _t, ...rest } = args;
  void _c;
  void _t;
  return createHash("sha256").update(JSON.stringify(canon(rest))).digest("base64url").slice(0, 32);
};

/** A token proving this exact action was previewed to this staff member (valid 10 minutes). */
export function confirmToken(staffId: string, tool: string, args: Record<string, unknown>): string {
  return sign("confirm", { u: staffId, t: tool, a: argsHash(args), exp: now() + 600 });
}
export function confirmTokenValid(token: unknown, staffId: string, tool: string, args: Record<string, unknown>): boolean {
  if (typeof token !== "string") return false;
  const t = verify<{ u: string; t: string; a: string }>("confirm", token);
  return Boolean(t && t.u === staffId && t.t === tool && t.a === argsHash(args));
}

/** Ties the consent form post to the page shown to this user for this client. */
export function csrfToken(userId: string, clientId: string, challenge: string): string {
  return sign("csrf", { u: userId, c: hash(clientId), ch: challenge, exp: now() + 600 });
}
export function csrfValid(token: string, userId: string, clientId: string, challenge: string): boolean {
  const t = verify<{ u: string; c: string; ch: string }>("csrf", token);
  return Boolean(t && t.u === userId && t.c === hash(clientId) && t.ch === challenge);
}
