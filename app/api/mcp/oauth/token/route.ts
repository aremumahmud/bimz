import { NextResponse } from "next/server";
import { baseUrlFrom, CORS, issueTokens, mcpConfigured, readClient, readRefresh, redeemCode, staffForUser } from "@/lib/mcp/auth";

export const runtime = "nodejs";

/* OAuth token endpoint: authorization_code (+PKCE) and refresh_token grants. */
async function params(req: Request): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") || "";
  if (type.includes("application/json")) return ((await req.json().catch(() => ({}))) as Record<string, string>) ?? {};
  const f = new URLSearchParams(await req.text());
  return Object.fromEntries(f.entries());
}

const fail = (error: string, description: string, status = 400) =>
  NextResponse.json({ error, error_description: description }, { status, headers: { ...CORS, "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!mcpConfigured()) return fail("server_error", "The assistant connection isn't configured on this site yet.", 503);
  const p = await params(req);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const clientId = str(p.client_id);
  const aud = baseUrlFrom(req);
  if (!readClient(clientId)) return fail("invalid_client", "Unknown client.", 401);

  if (p.grant_type === "authorization_code") {
    const r = redeemCode(str(p.code), { clientId, redirectUri: str(p.redirect_uri), verifier: str(p.code_verifier) });
    if (!r) return fail("invalid_grant", "The code is invalid, expired, or the PKCE check failed.");
    const staff = await staffForUser(r.userId, r.iat);
    if (!staff) return fail("access_denied", "This account doesn't have staff access.", 403);
    return NextResponse.json(issueTokens(r.userId, clientId, aud), { headers: { ...CORS, "Cache-Control": "no-store" } });
  }

  if (p.grant_type === "refresh_token") {
    const r = readRefresh(str(p.refresh_token), clientId, aud);
    if (!r) return fail("invalid_grant", "The refresh token is invalid or expired — sign in again.");
    const staff = await staffForUser(r.userId, r.iat);
    if (!staff) return fail("invalid_grant", "Access was removed — sign in again.");
    return NextResponse.json(issueTokens(r.userId, clientId, aud, r.origAuth), { headers: { ...CORS, "Cache-Control": "no-store" } });
  }

  return fail("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
