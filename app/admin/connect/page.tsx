import { headers } from "next/headers";
import DisconnectAssistants from "@/components/admin/DisconnectAssistants";
import { TOOLS } from "@/lib/mcp/tools";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* Staff: connect Claude or ChatGPT to the Bimz admin (MCP server). */
export default async function ConnectPage() {
  await requireStaff();
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "bimzhair.com";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const url = `${proto}://${host}/api/mcp`;
  const reads = TOOLS.filter((t) => t.annotations.readOnlyHint).length;

  return (
    <div className="adm-page">
      <header className="adm-head">
        <h1>Connect Claude or ChatGPT</h1>
        <p>Run the back office by chatting: “What&apos;s on today?”, “Any quotes waiting?”, “Send Ada a quote for $1,450, ready in 3 weeks”. The assistant uses your Bimz staff login and the same rules as the admin.</p>
      </header>

      <div className="adm-card cn">
        <h2>Your connector address</h2>
        <code className="cn-url">{url}</code>
        <p className="adm-note">Use this exact address. You&apos;ll be asked to sign in with your Bimz staff account and press Allow.</p>
      </div>

      <div className="cn-grid">
        <div className="adm-card cn">
          <h2>Claude</h2>
          <ol>
            <li>Open Claude → <b>Settings → Connectors</b> → <b>Add custom connector</b>.</li>
            <li>Name it “BIMZ aremumahmud2003” and paste the address above.</li>
            <li>Click <b>Connect</b>, sign in with your Bimz staff account and press <b>Allow</b>.</li>
            <li>In a chat, turn on “BIMZ aremumahmud2003” from the tools menu and ask away.</li>
          </ol>
          <p className="adm-note">Works in Claude on the web, desktop and mobile. Claude Code: <code>claude mcp add --transport http bimz {url}</code></p>
        </div>
        <div className="adm-card cn">
          <h2>ChatGPT</h2>
          <ol>
            <li>Open ChatGPT → <b>Settings → Apps &amp; Connectors</b> (turn on <b>Developer mode</b> under Advanced if you don&apos;t see “Create”).</li>
            <li>Click <b>Create</b>, name it “BIMZ aremumahmud2003”, paste the address and choose <b>OAuth</b>.</li>
            <li>Sign in with your Bimz staff account and press <b>Allow</b>.</li>
            <li>In a chat, add “BIMZ aremumahmud2003” from the + menu.</li>
          </ol>
          <p className="adm-note">Custom connectors need a ChatGPT plan that supports them.</p>
        </div>
      </div>

      <div className="adm-card cn">
        <h2>What it can do</h2>
        <p>{TOOLS.length} tools — {reads} to look things up, {TOOLS.length - reads} to act. Anything that emails a client, takes or marks a payment, creates a discount or sends a newsletter shows you a preview first and only happens after you say yes. Every action is logged under your name.</p>
        <ul className="cn-tools">
          {TOOLS.map((t) => <li key={t.name} className={t.annotations.readOnlyHint ? "read" : "act"}>{t.title}</li>)}
        </ul>
      </div>

      <div className="adm-card cn">
        <h2>Lost a device, or want to start fresh?</h2>
        <p>Sign every assistant out of your account. You can reconnect straight away.</p>
        <DisconnectAssistants />
      </div>
    </div>
  );
}
