import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { csrfToken, mcpConfigured, readClient, redirectTrust, SCOPE, staffForUser } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect an AI assistant — Bimz Hair", robots: { index: false, follow: false } };

/* OAuth consent screen: a staff member allows Claude / ChatGPT (or another MCP
   client) to act on the Bimz admin as them. */

type SP = Record<string, string | undefined>;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mcpa">
      <div className="mcpa-card">
        <div className="mcpa-brand">Bimz Hair</div>
        {children}
      </div>
    </div>
  );
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const clientId = sp.client_id ?? "";
  const redirectUri = sp.redirect_uri ?? "";
  const client = readClient(clientId);

  const problem =
    !mcpConfigured() ? "Assistant connections aren't set up on this site yet."
    : !client ? "This connection request isn't valid (unknown app). Start the connection again from Claude or ChatGPT."
    : !client.redirectUris.includes(redirectUri) ? "This connection request doesn't match the app's registered address."
    : sp.response_type !== "code" ? "Unsupported request type."
    : !sp.code_challenge || sp.code_challenge_method !== "S256" ? "This app must use a secure (PKCE) sign-in."
    : null;
  if (problem) {
    return <Shell><h1>Can&apos;t connect</h1><p>{problem}</p></Shell>;
  }

  // Must be signed in as staff.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const back = `/mcp/authorize?${new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]).toString()}`;
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }
  const staff = await staffForUser(data.user.id, Math.floor(Date.now() / 1000));
  if (!staff) {
    return <Shell><h1>Staff access needed</h1><p>You&apos;re signed in as {data.user.email}, which isn&apos;t a Bimz staff account. Sign in with your staff account to connect an assistant.</p></Shell>;
  }

  const hidden = { client_id: clientId, redirect_uri: redirectUri, state: sp.state ?? "", code_challenge: sp.code_challenge!, scope: sp.scope || SCOPE, csrf: csrfToken(staff.id, clientId, sp.code_challenge!) };
  const { host, known } = redirectTrust(redirectUri);

  return (
    <Shell>
      <h1>Connect {client!.name}?</h1>
      <p className={`mcpa-dest${known ? "" : " warn"}`}>
        {known ? "Sign-in will be returned to " : "⚠ Unrecognised app — sign-in will be sent to "}<b>{host}</b>
        {known ? "" : ". Only continue if you set this connection up yourself just now. If someone sent you this link, press Cancel."}
      </p>
      <p className="mcpa-lede"><b>{client!.name}</b> wants to work on the Bimz admin as <b>{staff.email}</b>.</p>
      <ul className="mcpa-list">
        <li>See consultations, custom builds, orders, shipping, clients and their forms, products, stock, reviews and the newsletter</li>
        <li>Move items along the pipelines, send quotes, replies and invoices, update stock and products — the same things you can do in the admin</li>
        <li>Anything that emails a client, charges money or sends a newsletter needs a second confirmation</li>
        <li>Everything it does is logged under your name</li>
      </ul>
      <p className="mcpa-small">You can disconnect any time from the app, or sign every assistant out from Admin → Claude &amp; ChatGPT.</p>
      <form method="post" action="/api/mcp/oauth/authorize" className="mcpa-actions">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="submit" name="decision" value="deny" className="mcpa-btn ghost">Cancel</button>
        <button type="submit" name="decision" value="allow" className="mcpa-btn">Allow</button>
      </form>
    </Shell>
  );
}
