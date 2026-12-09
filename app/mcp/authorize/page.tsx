import { redirect } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, BubbleChatIcon, CheckmarkCircle02Icon, SparklesIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { createClient } from "@/lib/supabase/server";
import { csrfToken, mcpConfigured, readClient, redirectTrust, SCOPE, staffForUser } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect an AI assistant — Bimz Hair", robots: { index: false, follow: false } };

/* OAuth consent screen: a staff member allows Claude / ChatGPT (or another MCP
   client) to work in the Bimz admin as them. One soft, friendly card. */

type SP = Record<string, string | undefined>;
const CONNECTOR = "BIMZ aremumahmud2003";

/** Which assistant is connecting, judged by where the sign-in goes back to (not the self-declared name). */
function brandFor(host: string): { logo: string; label: string } | null {
  if (/(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(host)) return { logo: "/brands/claude.svg", label: "Claude" };
  if (/(^|\.)(chatgpt\.com|openai\.com)$/.test(host)) return { logo: "/brands/chatgpt.svg", label: "ChatGPT" };
  return null;
}

function Shell({ app, host, children }: { app?: string; host?: string; children: React.ReactNode }) {
  const brand = host ? brandFor(host) : null;
  return (
    <section className="mcpa">
      <div>
        <div className="mcpa-card">
          <div className="mcpa-pair" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mcp-icon.png" alt="" className="mcpa-pair-icon" />
            {app && (
              <>
                <span className="mcpa-pair-dots"><i /><i /><i /></span>
                {brand ? (
                  <span className="mcpa-pair-app logo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={brand.logo} alt="" />
                  </span>
                ) : (
                  <span className="mcpa-pair-app">{app.trim().charAt(0).toUpperCase() || "A"}</span>
                )}
              </>
            )}
          </div>
          {children}
        </div>
        <div className="mcpa-foot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mcp-icon.png" alt="" />
          {CONNECTOR}
        </div>
      </div>
    </section>
  );
}

function Problem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Shell>
      <h1 className="mcpa-title">{title}</h1>
      <p className="mcpa-sub">{children}</p>
    </Shell>
  );
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const clientId = sp.client_id ?? "";
  const redirectUri = sp.redirect_uri ?? "";
  const client = readClient(clientId);

  const problem =
    !mcpConfigured() ? "Assistant connections aren't set up on this site yet."
    : !client ? "This link has expired or isn't quite right. Please start the connection again from Claude or ChatGPT."
    : !client.redirectUris.includes(redirectUri) ? "This link doesn't match the app that asked to connect. Please start again from Claude or ChatGPT."
    : sp.response_type !== "code" ? "This app asked to connect in a way we don't support yet."
    : !sp.code_challenge || sp.code_challenge_method !== "S256" ? "This app needs to use a secure sign-in to connect."
    : null;
  if (problem) return <Problem title="Hmm, that didn't work">{problem}</Problem>;

  // Must be signed in as staff.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const back = `/mcp/authorize?${new URLSearchParams(Object.entries(sp).filter(([, v]) => typeof v === "string") as [string, string][]).toString()}`;
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }
  const staff = await staffForUser(data.user.id, Math.floor(Date.now() / 1000));
  if (!staff) {
    return (
      <Problem title="This one's for the Bimz team">
        You&apos;re signed in as <b>{data.user.email}</b>. To connect an assistant, sign out and sign back in with your staff account.
      </Problem>
    );
  }

  const hidden = { client_id: clientId, redirect_uri: redirectUri, state: sp.state ?? "", code_challenge: sp.code_challenge!, scope: sp.scope || SCOPE, csrf: csrfToken(staff.id, clientId, sp.code_challenge!) };
  const { host, known } = redirectTrust(redirectUri);
  const app = brandFor(host)?.label ?? (client!.name || "An app");

  return (
    <Shell app={app} host={host}>
      <h1 className="mcpa-title">Let <em>{app}</em> help with Bimz?</h1>
      <p className="mcpa-sub">{app} would like to lend a hand with the back office, using your account.</p>

      <div className="mcpa-who">
        <b>{staff.email}</b>
        <span className="sep" aria-hidden="true" />
        <span className={`mcpa-host${known ? "" : " warn"}`}>
          <HugeiconsIcon icon={known ? CheckmarkCircle02Icon : Alert02Icon} size={14} strokeWidth={2} /> {host}
        </span>
      </div>

      {!known && (
        <p className="mcpa-warn" role="alert">
          <HugeiconsIcon icon={Alert02Icon} size={18} strokeWidth={1.8} />
          <span>We don&apos;t recognise this app. Only carry on if you started this connection yourself just now. If someone sent you this link, tap Not now.</span>
        </p>
      )}

      <ul className="mcpa-can">
        <li><span aria-hidden="true"><HugeiconsIcon icon={ViewIcon} size={18} strokeWidth={1.6} /></span>Look at your bookings, orders, clients and stock</li>
        <li><span aria-hidden="true"><HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.6} /></span>Help with everyday tasks, like quotes and moving orders along</li>
        <li><span aria-hidden="true"><HugeiconsIcon icon={BubbleChatIcon} size={18} strokeWidth={1.6} /></span>Always check with you before emailing anyone or taking payment</li>
      </ul>

      <form method="post" action="/api/mcp/oauth/authorize" className="mcpa-actions">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="submit" name="decision" value="allow" className="mcpa-allow">Allow {app}</button>
        <button type="submit" name="decision" value="deny" className="mcpa-cancel">Not now</button>
      </form>

      <p className="mcpa-note">You can disconnect any time in {app}, or from Admin → Claude &amp; ChatGPT.</p>
    </Shell>
  );
}
