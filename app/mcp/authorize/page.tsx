import { redirect } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowDataTransferHorizontalIcon,
  BubbleChatIcon,
  CheckmarkCircle02Icon,
  Logout01Icon,
  SecurityCheckIcon,
  Task01Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { createClient } from "@/lib/supabase/server";
import { csrfToken, mcpConfigured, readClient, redirectTrust, SCOPE, staffForUser } from "@/lib/mcp/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect an AI assistant — Bimz Hair", robots: { index: false, follow: false } };

/* OAuth consent screen (v5): a staff member allows Claude / ChatGPT (or another
   MCP client) to work in the Bimz admin as them. Split layout like /login:
   plum brand panel + paper card. */

type SP = Record<string, string | undefined>;
const CONNECTOR = "BIMZ aremumahmud2003";

const PERKS = [
  { icon: BubbleChatIcon, label: "Ask in plain words, like you would a colleague" },
  { icon: SecurityCheckIcon, label: "Nothing changes until you say yes" },
  { icon: Task01Icon, label: "Every action is logged under your name" },
];

/** Which assistant is connecting, judged by where the sign-in goes back to (not the self-declared name). */
function brandFor(host: string): { logo: string; label: string } | null {
  if (/(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(host)) return { logo: "/brands/claude.svg", label: "Claude" };
  if (/(^|\.)(chatgpt\.com|openai\.com)$/.test(host)) return { logo: "/brands/chatgpt.svg", label: "ChatGPT" };
  return null;
}

function Shell({ app, host, children }: { app?: string; host?: string; children: React.ReactNode }) {
  const brand = host ? brandFor(host) : null;
  return (
    <section className="view v5page v5-auth mcpa">
      <aside className="v5-auth-brand mcpa-brand">
        <div className="mcpa-pair" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mcp-icon.png" alt="" className="mcpa-pair-icon" />
          {app && (
            <>
              <span className="mcpa-pair-link"><HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} size={18} strokeWidth={1.8} /></span>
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
        <div className="v5-auth-brand-copy">
          <span className="v5eyebrow">{CONNECTOR}</span>
          <h2>Run Bimz from a chat.</h2>
          <ul>
            {PERKS.map((p) => (
              <li key={p.label}>
                <span aria-hidden="true"><HugeiconsIcon icon={p.icon} size={16} strokeWidth={1.7} /></span>
                {p.label}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="v5-auth-main">
        <div className="v5-auth-card mcpa-card">{children}</div>
      </div>
    </section>
  );
}

function Problem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Shell>
      <span className="v5eyebrow mcpa-eyebrow">Connection request</span>
      <h1 className="v5-auth-title mcpa-title">{title}</h1>
      <p className="v5-auth-sub">{children}</p>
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
    : !client ? "This connection request isn't valid. Please start the connection again from Claude or ChatGPT."
    : !client.redirectUris.includes(redirectUri) ? "This connection request doesn't match the app's registered address. Please start again from Claude or ChatGPT."
    : sp.response_type !== "code" ? "This app asked to connect in a way we don't support."
    : !sp.code_challenge || sp.code_challenge_method !== "S256" ? "This app needs to use a secure (PKCE) sign-in to connect."
    : null;
  if (problem) return <Problem title="Can't connect">{problem}</Problem>;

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
      <Problem title="Staff access needed">
        You&apos;re signed in as <b>{data.user.email}</b>, which isn&apos;t a Bimz staff account. Sign out, then sign in with your staff account to connect an assistant.
      </Problem>
    );
  }

  const hidden = { client_id: clientId, redirect_uri: redirectUri, state: sp.state ?? "", code_challenge: sp.code_challenge!, scope: sp.scope || SCOPE, csrf: csrfToken(staff.id, clientId, sp.code_challenge!) };
  const { host, known } = redirectTrust(redirectUri);
  const app = brandFor(host)?.label ?? (client!.name || "An app");

  return (
    <Shell app={app} host={host}>
      <span className="v5eyebrow mcpa-eyebrow">Connection request</span>
      <h1 className="v5-auth-title mcpa-title">Connect {app}?</h1>
      <p className="v5-auth-sub">{app} would like to help you run the Bimz back office, signed in as you.</p>

      <dl className="mcpa-who">
        <div>
          <dt>Your account</dt>
          <dd>{staff.email}</dd>
        </div>
        <div>
          <dt>App</dt>
          <dd>
            {app} <span className={`mcpa-host${known ? "" : " warn"}`}>
              <HugeiconsIcon icon={known ? CheckmarkCircle02Icon : Alert02Icon} size={14} strokeWidth={2} /> {host}
            </span>
          </dd>
        </div>
      </dl>

      {!known && (
        <p className="mcpa-warn" role="alert">
          <HugeiconsIcon icon={Alert02Icon} size={18} strokeWidth={1.8} />
          <span>We don&apos;t recognise this app. Only continue if you started this connection yourself just now. If someone sent you this link, please press Cancel.</span>
        </p>
      )}

      <div className="mcpa-can">
        <h2>It will be able to</h2>
        <ul>
          <li>
            <span aria-hidden="true"><HugeiconsIcon icon={ViewIcon} size={16} strokeWidth={1.7} /></span>
            <div><b>See</b> consultations, custom builds, orders, shipping, client forms, products, reviews and the newsletter.</div>
          </li>
          <li>
            <span aria-hidden="true"><HugeiconsIcon icon={Task01Icon} size={16} strokeWidth={1.7} /></span>
            <div><b>Help out</b> by moving items along the pipelines, sending quotes, replies and invoices, and updating stock. It can do the same things you can do in the admin.</div>
          </li>
          <li>
            <span aria-hidden="true"><HugeiconsIcon icon={SecurityCheckIcon} size={16} strokeWidth={1.7} /></span>
            <div><b>Always ask first</b> before anything that emails a client, takes payment or sends a newsletter. It shows you a preview, and nothing happens until you say yes.</div>
          </li>
        </ul>
      </div>

      <form method="post" action="/api/mcp/oauth/authorize" className="mcpa-actions">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button type="submit" name="decision" value="allow" className="v5btn v5btn-ink mcpa-allow">Allow {app}</button>
        <button type="submit" name="decision" value="deny" className="mcpa-cancel">Cancel</button>
      </form>

      <p className="mcpa-note">
        <HugeiconsIcon icon={Logout01Icon} size={14} strokeWidth={1.8} />
        You can disconnect any time from {app}, or sign out every assistant from Admin → Claude &amp; ChatGPT.
      </p>
    </Shell>
  );
}
