import { NextResponse } from "next/server";
import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

export const runtime = "nodejs";

// One-shot OAuth callback: exchanges the ?code for a permanent Admin API access
// token, writes it to .shopify-token.json (gitignored), and shows it on-page.
// Used once to mint SHOPIFY_ADMIN_API_TOKEN for the headless store.
//
// DISABLED by default now that the token is minted. To re-mint later, set
// ENABLE_SHOPIFY_OAUTH=1 in .env.local, restart, and re-run the install link.
export async function GET(req: Request) {
  if (process.env.ENABLE_SHOPIFY_OAUTH !== "1") {
    return NextResponse.json({ disabled: "Set ENABLE_SHOPIFY_OAUTH=1 to use this one-shot token minting route." }, { status: 404 });
  }
  const url = new URL(req.url);
  const params = url.searchParams;
  const shop = params.get("shop");
  const code = params.get("code");
  const hmac = params.get("hmac");

  if (!shop || !code) {
    return NextResponse.json({ error: "Missing shop or code" }, { status: 400 });
  }

  const secret = process.env.SHOPIFY_APP_CLIENT_SECRET;
  const clientId = process.env.SHOPIFY_APP_CLIENT_ID;
  if (!secret || !clientId) {
    return NextResponse.json({ error: "SHOPIFY_APP_CLIENT_ID/SECRET not set" }, { status: 500 });
  }

  // Verify the HMAC to confirm the request really came from Shopify.
  const message = Array.from(params.entries())
    .filter(([k]) => k !== "hmac" && k !== "signature")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const digest = crypto.createHmac("sha256", secret).update(message).digest("hex");
  const hmacOk = hmac
    ? crypto.timingSafeEqual(Buffer.from(digest, "utf8"), Buffer.from(hmac, "utf8"))
    : false;
  if (!hmacOk) {
    return NextResponse.json({ error: "HMAC validation failed" }, { status: 401 });
  }

  // Exchange the authorization code for a permanent (offline) access token.
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: secret, code }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; scope?: string };
  if (!res.ok || !body.access_token) {
    return NextResponse.json({ error: "Token exchange failed", detail: body }, { status: 502 });
  }

  // Persist to a gitignored file so it can be copied into .env.local.
  try {
    await fs.writeFile(
      path.join(process.cwd(), ".shopify-token.json"),
      JSON.stringify({ shop, access_token: body.access_token, scope: body.scope }, null, 2),
    );
  } catch {
    /* best effort */
  }

  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><body style="font:16px system-ui;padding:40px;max-width:720px;margin:auto">
     <h2>✅ Admin token minted</h2>
     <p>Scopes: <code>${body.scope ?? ""}</code></p>
     <p>Token (also saved to <code>.shopify-token.json</code>):</p>
     <pre style="background:#f4f4f5;padding:16px;border-radius:8px;white-space:pre-wrap;word-break:break-all">${body.access_token}</pre>
     <p>You can close this tab — Claude will pick it up.</p>
     </body>`,
    { headers: { "Content-Type": "text/html" } },
  );
}
