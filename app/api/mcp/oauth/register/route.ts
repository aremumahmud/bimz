import { NextResponse } from "next/server";
import { CORS, registerClient, validRedirect } from "@/lib/mcp/auth";

export const runtime = "nodejs";

/* Dynamic client registration (RFC 7591). Public clients only; the client id
   is a signed record of the redirect URIs, so nothing is stored. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { redirect_uris?: unknown; client_name?: unknown; token_endpoint_auth_method?: unknown };
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (!uris.length || uris.length > 10 || !uris.every(validRedirect)) {
    return NextResponse.json({ error: "invalid_redirect_uri", error_description: "Provide 1–10 https (or loopback) redirect URIs." }, { status: 400, headers: CORS });
  }
  const name = typeof b.client_name === "string" ? b.client_name.slice(0, 80) : null;
  const clientId = registerClient(uris, name);
  return NextResponse.json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name ?? "MCP client",
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    { status: 201, headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
