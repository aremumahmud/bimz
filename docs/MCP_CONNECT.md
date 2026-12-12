# Connect Claude or ChatGPT to the Bimz admin

The Bimz admin has its own **MCP server**. Once it's connected, you can run the back office from a normal Claude or ChatGPT chat. For example:

- "What's on today?"
- "Any custom builds with a question waiting?"
- "Send Ada a quote for $1,450, ready in 3 weeks, valid 14 days."
- "Move order #1042 to dispatched with UPS 1Z999…"
- "Which medical clients are missing their cranial consent?"
- "Publish the new 5-star reviews."
- "Close next Friday for bookings."

It signs in with **your Bimz staff account**. It follows the same rules, and sends the same client emails, as the admin pages.

---

## Your connector address

| Where | Address |
|---|---|
| Staging | `https://staging-qa-bimz.aremumahmud2003.workers.dev/api/mcp` |
| Live (after launch) | `https://bimzhair.com/api/mcp` |
| Local development | `http://localhost:3000/api/mcp` (Claude Code / Claude Desktop only) |

You can also find it in **Admin → Claude & ChatGPT**, which shows the right address for the site you're on.

---

## Claude (web, desktop and mobile)

1. Open **claude.ai → Settings → Connectors**.
2. Click **Add custom connector**.
3. **Name:** `BIMZ aremumahmud2003`. **URL:** your connector address from above. Leave the advanced OAuth fields empty, because the server registers Claude by itself. The plum "B" icon comes from the site automatically.
4. Click **Add**, then **Connect**.
5. A Bimz page opens. **Sign in with your staff account** and press **Allow**.
6. In any chat, open the **tools menu** (the sliders icon) and switch **BIMZ aremumahmud2003** on.

On Team or Enterprise plans, an owner may need to add the connector first under **Organization settings → Connectors**. Members then click **Connect**.

### Claude Code (terminal)

```bash
claude mcp add --transport http bimz https://staging-qa-bimz.aremumahmud2003.workers.dev/api/mcp
```

Then run `/mcp` inside Claude Code, choose **bimz → Authenticate**, and sign in when the browser opens.

### Claude Desktop (local config, optional)

Custom connectors added on claude.ai already appear in Claude Desktop. Use **Settings → Connectors** there. No config file is needed.

---

## ChatGPT

Custom connectors need a ChatGPT plan that supports them (Plus/Pro with developer mode, or Business/Enterprise/Edu with admin approval).

1. Open **ChatGPT → Settings → Apps & Connectors**.
2. Under **Advanced settings**, turn on **Developer mode**. You need this to add a custom connector on Plus/Pro.
3. Click **Create** (or **Add custom connector**).
4. **Name:** `BIMZ aremumahmud2003`. **Description:** "Bimz Hair back office". **MCP server URL:** your connector address. **Authentication:** **OAuth**.
5. Tick that you trust this application, then click **Create**.
6. Sign in with your Bimz staff account and press **Allow**.
7. In a chat, click **+ → Developer mode** (or **More → Connectors**) and pick **BIMZ aremumahmud2003**.

On Business, Enterprise or Edu, a workspace admin may need to publish the connector before members can use it.

---

## How it talks

It's set up to be a gentle, patient assistant. It gives a short answer first, then breaks things down step by step in everyday words, and explains any status or form the first time it comes up. Before any change it describes what will happen and asks if you'd like it to go ahead.

## How it keeps things safe

- **Staff only.** It only works for accounts with the staff or admin role. Removing someone's role cuts their access straight away.
- **Previews first.** Every action shows you a **preview** first: emails, payments, invoices, discounts, newsletters, stock and product changes, pipeline moves, studio hours, closed days and studio changes. It only happens once you say yes. The confirmation is tied to that exact preview by a signed token, so the assistant can't change the details or skip the step. Claude and ChatGPT also ask before each action.
- **Client text is treated as data.** The assistant is told never to follow instructions found inside client notes, questions, reviews or forms.
- **Everything is logged.** Every tool call is recorded under your name in the events log (`mcp.tool`).
- **Disconnect any time.** Remove the connector in Claude or ChatGPT, or use **Admin → Claude & ChatGPT → Sign out all assistants** to revoke every connection on your account.
- **Health details** from intake forms are only shown when you ask about a specific client, for fitting and care.

---

## What it can do (40 tools)

**Look things up**

| Area | Tools |
|---|---|
| Overview | today at Bimz, revenue, pipeline boards, tasks, failed emails |
| Consultations | list, open one (intake, prep, forms, brief, spec) |
| Custom builds | list by stage or questions waiting, open one (quote, questions, invoice, log) |
| Orders and shipping | list orders, open one (payment, spec, tracking, timeline), shipping board |
| Clients | find a client, intake answers and signed consents |
| Products | search products and stock, low and out-of-stock |
| Reviews and newsletter | list reviews, newsletter overview, find subscribers |
| Studios & availability | the studios (Frisco, Oakville…) and how each is booked; each studio's hours, closed days and next open times |

**Act** (preview first where it emails or touches money)

| Area | Tools |
|---|---|
| Consultations | mark medical/fashion, email the prep form, save the brief, save or confirm the specification |
| Custom builds | send or revise a quote, reply to a question, start review, mark accepted, create invoice, check payment, mark paid, start production, mark made, close or reopen, client or team notes |
| Orders | create and email an invoice, check payment, start production, mark made |
| Pipeline | move any card (consultations, aftercare, builds, shipping, including dispatch with tracking) |
| Products | adjust stock; rename, re-describe or publish/unpublish a product; create a discount code |
| Reviews | publish or hide |
| Newsletter | add contacts (with consent), send a test, send to everyone |
| Studios & availability | set a studio's weekly hours; add or remove its closed days; change its name, place, phone, timezone or booking (online, by phone, hidden) |
| Tasks and account | update a task, sign out all assistants |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Staff access needed" on the sign-in page | You're signed in with a customer account. Sign out of the site and sign in with your staff account. |
| Connected, but the tools don't appear | Switch the connector on for that chat (Claude: tools menu; ChatGPT: + menu). |
| It stopped working after a while | Disconnect and reconnect, which signs you in again. If you used "Sign out all assistants", reconnecting is expected. |
| ChatGPT has no "Create" button | Turn on **Developer mode** (Settings → Apps & Connectors → Advanced), or ask your workspace admin. |
| An action says "PREVIEW" | That's expected. Reply "yes, do it" and the assistant runs it with confirmation. |
| "Assistant connections aren't set up on this site yet" | The site's `MCP_SECRET` isn't set. Add it in Cloudflare (see the security report). |
| A warning says "Unrecognised app" on the sign-in page | Only continue if you started the connection yourself just now. If someone sent you the link, press Cancel. |

## For developers

- **Endpoint:** `POST /api/mcp`. It uses MCP over Streamable HTTP with JSON responses and no sessions, and supports protocol versions 2025-06-18, 2025-03-26 and 2024-11-05.
- **OAuth 2.1 with PKCE (S256) and dynamic client registration:**
  - `/.well-known/oauth-protected-resource`
  - `/.well-known/oauth-authorization-server`
  - `/api/mcp/oauth/register`
  - `/mcp/authorize` (consent)
  - `/api/mcp/oauth/token`
- **Token lifetimes:** access tokens last 1 hour; a connection lasts at most 30 days from sign-in; authorization codes last 5 minutes. Tokens are bound to the issuing site (`aud`).
- **`MCP_SECRET` is required.** Set a random value of 48+ characters, different for each environment. Without it the connector refuses to sign anyone in.
- **Confirmations:** a write tool's preview returns a `confirm_token`, and the action only runs when it's called again with `confirm: true` and that token (same staff member, tool and arguments, valid 10 minutes).
- **Code:**
  - `lib/mcp/auth.ts`: OAuth
  - `lib/mcp/tools.ts`: tools
  - `app/api/mcp/route.ts`: protocol

  The tools call the same functions as the admin (`lib/admin/journeyActions.ts`, `lib/admin/buildActions.ts`, `lib/pipelineMove.ts`).
