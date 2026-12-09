import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { csrfValid, issueCode, mcpConfigured, readClient, SCOPE, staffForUser } from "@/lib/mcp/auth";

export const runtime = "nodejs";

/* The consent form posts here. Re-checks everything, then sends the browser
   back to the MCP client with an authorization code (or access_denied). */
export async function POST(req: Request) {
  // Same-site form posts only.
  // Browsers send `Origin: null` under some referrer policies, so also accept
  // their Sec-Fetch-Site signal. The signed CSRF token is still required below.
  const origin = req.headers.get("origin");
  const fetchSite = req.headers.get("sec-fetch-site");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const selves = new Set([new URL(req.url).origin, host ? `https://${host}` : "", host ? `http://${host}` : ""]);
  const sameSite = (origin && origin !== "null" && selves.has(origin)) || fetchSite === "same-origin";
  const crossSite = (origin && origin !== "null" && !selves.has(origin)) || (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none");
  if (!sameSite || crossSite) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  if (!mcpConfigured()) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const f = await req.formData();
  const get = (k: string) => String(f.get(k) ?? "");
  const clientId = get("client_id");
  const redirectUri = get("redirect_uri");
  const state = get("state");
  const client = readClient(clientId);
  if (!client || !client.redirectUris.includes(redirectUri)) return NextResponse.json({ error: "Invalid client or redirect" }, { status: 400 });

  const back = new URL(redirectUri);
  if (state) back.searchParams.set("state", state);

  if (get("decision") !== "allow") {
    back.searchParams.set("error", "access_denied");
    return NextResponse.redirect(back.toString(), 303);
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const staff = data.user ? await staffForUser(data.user.id, Math.floor(Date.now() / 1000)) : null;
  if (!staff) {
    back.searchParams.set("error", "access_denied");
    back.searchParams.set("error_description", "Staff sign-in required");
    return NextResponse.redirect(back.toString(), 303);
  }

  const challenge = get("code_challenge");
  if (!/^[A-Za-z0-9_-]{43}$/.test(challenge)) return NextResponse.json({ error: "Invalid PKCE challenge" }, { status: 400 });
  if (!csrfValid(get("csrf"), staff.id, clientId, challenge)) {
    back.searchParams.set("error", "access_denied");
    back.searchParams.set("error_description", "The approval page expired — start the connection again");
    return NextResponse.redirect(back.toString(), 303);
  }
  const code = issueCode({ clientId, userId: staff.id, redirectUri, challenge, scope: get("scope") || SCOPE });
  back.searchParams.set("code", code);
  return NextResponse.redirect(back.toString(), 303);
}
