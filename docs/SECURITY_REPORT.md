# Bimz Hair: security review

**Date:** 9 December 2026
**Scope:** the whole system on branch `staging-qa`, including the new MCP server (Claude/ChatGPT connector).
**Method:** two independent read-only code reviews (Claude Fable 5.2), one covering sign-in, admin and MCP, the other the public surface. The critical database findings were then checked against the **live** database's policies and grants, and the code fixes were re-tested.

**Overall:** the most serious problems were in the **database permissions**. Any customer could make themselves an admin, and could edit their own bookings directly. Next came an **API key committed to GitHub**, then several medium issues around email escaping, redirects, uploads and the new MCP server's confirmations. Most issues are now fixed in code. **Update, 9 Dec:** the migration (A) is applied, `MCP_SECRET` (C) is set on staging and rate limiting (D) is in the code. Only revoking the Alibaba key (B) and the optional Turnstile step remain.

---

## 1. Actions that need you

| # | What | Why it matters | How |
|---|---|---|---|
| **A** ✅ done 9 Dec | **Apply the database migration** `supabase/migrations/0010_lock_roles_and_bookings.sql` | Until it's applied, **any signed-in customer can make themselves admin** (confirmed on the live database), edit or confirm their own bookings, and read every published review's secret edit link. | I dry-ran it on the live database inside a rolled-back transaction, and every check passed (see section 4). Approve it and I'll apply it, or run it in the Supabase SQL editor. |
| **B** | **Revoke the Alibaba (DashScope) key** that was committed in `.env.example` (commit `e281a56`, on GitHub) | Anyone with repo access can use it and bill the account. I've blanked it in the file, but it stays in git history. | Alibaba Model Studio console → API keys → delete that key. If the repo was ever public, assume it's been seen. |
| **C** ✅ staging done 9 Dec (version `b1981e3d`); set a different one for live at launch | **Set `MCP_SECRET` on Cloudflare** (staging, and live at launch) | The MCP server now refuses to work without its own dedicated secret instead of borrowing the cron secret. Until it's set, connecting Claude or ChatGPT on staging shows "not set up yet". | A random value of 48+ characters, different for each environment. A local one has already been added to `.env.local`. |
| **D** ✅ rate limiting in code; Turnstile optional | **Turn on rate limiting / bot protection** for public forms | Booking, builder requests, intake, consent, newsletter and chat have no rate limits. They can be used to flood the staff inbox, fill every booking slot, or run up the AI bill. | Cloudflare dashboard → Security → WAF rate-limiting rules on `/api/*` (for example 20 requests/min per IP), and Turnstile on the booking and builder forms. |

Recommended soon:
- Set a dedicated `TRACKING_SECRET` (for quote and tracking links) and regenerate `CRON_SECRET` with 32+ random characters. **Rotating these invalidates links already sent**, so do it before launch.
- Check in the Supabase dashboard that **"Confirm email" is on**. Some order lookups assume confirmed emails.

---

## 2. Findings and status

✅ fixed in code (this branch) · 🗄️ fixed in the migration (needs A) · 🔧 needs you · 📝 noted / later

### Critical

| Finding | Where | Status |
|---|---|---|
| **Customer can self-promote to admin.** The `profiles` "self" policy allowed updating every column, including `role`. Confirmed live: the `authenticated` role had UPDATE on `role`. | `profiles` RLS / grants | 🗄️ Column-level grants (clients can only write data, name, email and timestamps) plus a trigger so only the server can set a role. An audit query is included. *(Right now there's 1 admin and 0 staff, so nobody has used it yet.)* |

### High

| Finding | Where | Status |
|---|---|---|
| Live-format DashScope API key committed and pushed | `.env.example` | ✅ removed from the file · 🔧 revoke the key (B) |
| Customers can write their own `bookings` (self-confirm, fake slots, bypass the medical gate) | `bookings` RLS | 🗄️ clients can now only **read** their own bookings |
| Published reviews expose their secret edit token, so anyone could rewrite or unpublish testimonials | `reviews` RLS, `/api/review/*` | 🗄️ public read removed (the site reads reviews server-side) · ✅ submit and upload only work while a review is still "requested" · ✅ the review photo must be our own upload |
| Open redirect after login (`/auth/callback?next=/%09/evil.com`) | auth callback, login | ✅ one shared helper resolves the URL and requires the same site |
| Editable `profiles.email` used to link paid Shopify orders, so an attacker could claim someone else's order | Shopify webhook | ✅ matches the verified sign-in email (new database function) with an exact-match fallback · 🗄️ the profile email can no longer be changed from the browser |
| `/api/orders` could show order history for an unconfirmed email | `/api/orders` | ✅ requires a confirmed email; exact, quoted Shopify search |
| Admin pages relied only on the layout for access control | 28 `app/admin/**/page.tsx` | ✅ every server-rendered admin page now calls `requireStaff()`, and middleware sends signed-out visitors to the login page |
| MCP tokens signed with the cron secret (fallback) | `lib/mcp/auth.ts` | ✅ requires a dedicated `MCP_SECRET` (32+ chars) and fails closed · 🔧 set it (C) |
| MCP prompt injection: client-written text could tell the AI to "mark paid / create a discount", and `confirm` was just a flag | MCP tools | ✅ confirmations must carry a **signed token from the exact preview** (same staff member, tool and arguments, valid 10 minutes) · ✅ the assistant is told that client text is data, never instructions · ✅ every write tool is marked destructive, so Claude and ChatGPT ask you first |

### Medium

| Finding | Status |
|---|---|
| HTML injection in emails through customer names (order, dispatch, review, aftercare and prep emails) | ✅ escaped everywhere, and the shared email template now escapes titles |
| Uploads trusted the file name and type (HTML/SVG into a public bucket) | ✅ JPG, PNG, WebP and HEIC only, with the extension set by the server · ✅ prep photos capped at 10 |
| No security headers | ✅ HSTS, nosniff, Referrer-Policy and Permissions-Policy site-wide; admin, login and connect screens can't be framed; private links send no referrer and aren't cached |
| XSS through chat markdown links (`"` not escaped) | ✅ quotes escaped; link URLs can't contain quotes or brackets |
| AI console rendered LLM-written HTML | ✅ sanitised with an allow-list |
| MCP revocation could be erased by saving Settings | ✅ the Settings save merges and never touches the `mcp` or `chatbot` keys; revocation also applies to codes in flight |
| MCP consent phishing (open registration, one-click Allow) | ✅ a signed anti-forgery token on the consent form; Origin header required; can't be framed; **big warning for unrecognised apps** with the destination shown; only known app schemes accepted |
| MCP refresh tokens lived for ever | ✅ every connection is capped at 30 days from sign-in; tokens are bound to the issuing site (`aud`) |
| Shipping board could move an unpaid or unmade order to dispatched or delivered | ✅ only orders already on the Shipping board can move; delivered is final and claimed atomically, so it can't double-email |
| MCP write tools without previews (stock, product edits, publishing reviews, adding contacts, closed days, medical/fashion, moving to Paid) | ✅ all now preview and need a confirm token |
| `/api/intake` revealed another client's booking ID | ✅ no longer returned |
| `/api/journey` could re-point any booking's design | ✅ the booking must be yours |
| Newsletter form could re-subscribe someone who unsubscribed | ✅ existing addresses are never flipped back on; name and source sanitised |
| Booking form: no email validation, unlimited fields (spam relay) | ✅ valid email required; names and fields stripped of tags and length-capped |
| `/api/consent` accepts consents for any name, email or booking | 📝 the admin shows guest consents by email match. Recommend requiring the booking's private link token for guests |
| No rate limiting on public endpoints | ✅ Middleware limits per IP and route, using a shared counter in Supabase (`hit_rate_limit`, migration 0011, applied). Public forms, uploads and AI: 10 POSTs/min. MCP sign-in and endpoint: 60/min. Webhooks, cron and admin APIs are exempt. Returns 429. If the database is unreachable, it falls back to Cloudflare's rate-limit binding plus a per-isolate window. Verified on staging: of 15 simultaneous posts, 10 allowed and 5 refused. |
| `/api/chat` and `/api/render` call paid AI with no limits | ✅ 10/min per IP (Bimz AI is being retired) |

### Low / info

| Finding | Status |
|---|---|
| Cron secret compared without constant time | ✅ `timingSafeEqual` |
| Malformed quote link crashed the page | ✅ handled |
| Consultation invoice price could be overridden in the request | ✅ always uses the agreed price |
| MCP: newsletter "test" could email any address | ✅ only your own address |
| MCP: search terms with `%`/`_` acted as wildcards | ✅ escaped |
| MCP: audit log could be lost; unlimited batch size | ✅ the log is written before replying; batches capped at 10 |
| MCP: internal error details returned | ✅ generic message (details only in server logs) |
| Shopify webhook dedupe and replay edge cases | 📝 handlers are idempotent; consider releasing the dedupe claim on failure |
| Prep and aftercare forms can be resubmitted | 📝 low impact |
| Builder share codes are short (4 characters) | 📝 they only expose design selections; lengthen when convenient |
| `/api/shopify/callback` (dev OAuth helper) | 📝 disabled unless `ENABLE_SHOPIFY_OAUTH=1`; delete before launch |
| `order_journeys.costs` and `events` readable by the owning customer | 📝 internal costs could be visible to that customer; move to staff-only before launch |
| Health and intake data sent to Claude/ChatGPT when you ask about a client | 📝 by design (staff ask for it); remember this data goes to the AI provider you connect |

---

## 3. What was checked and found sound

- **Admin APIs:** all 32 routes under `/api/admin/**` check staff, and user-role and product-delete routes require admin.
- **Booking change links:** 24 random bytes, only a hash stored, constant-time compare.
- **Quote and tracking links:** HMAC-signed and version-pinned, so a revised quote retires the old link; responses are single-use.
- **Shopify webhook:** HMAC over the raw body, constant-time, fails closed.
- **MCP sign-in:** HMAC-signed tokens of distinct kinds, S256 PKCE, exact redirect-URI binding, and a staff re-check on every call.
- **Private storage:** the uploads bucket is private, there are no client storage policies, and signed links are short-lived.
- **Secrets:** no secrets in `NEXT_PUBLIC_*`; `.env.local` and the token files are git-ignored (except the `.env.example` key above).
- **Row-level security:** enabled on every table. Staff tables are read-only for staff, with no client write policies (this depended on the admin fix above).

---

## 4. Verification

- **Migration dry run on the live database** (inside `BEGIN … ROLLBACK`, so nothing was kept). Acting as a signed-in customer:
  - ✓ changing `role` is refused
  - ✓ changing the account email is ignored
  - ✓ the normal profile save still works
  - ✓ updating or inserting bookings is refused
  - ✓ reading your own bookings still works
  - ✓ anonymous visitors and customers can no longer read review rows
  - ✓ the server can still manage profiles
  - ✓ the verified-email lookup works

  After the rollback, the live database was confirmed unchanged.
- **Migration applied on 9 Dec** in one transaction, then re-checked live: a browser role update is refused, a normal profile save works, a booking update is refused, own bookings can still be read, and anonymous visitors see 0 review and 0 booking rows. The only non-customer role is the single admin.
- **Rate limiting:** a unit test, a local check (the 11th POST returns 429) and a staging burst (15 simultaneous posts: 10 allowed, 5 refused). Cloudflare's own binding never refused on the preview URL, which is why the shared counter is the main limiter.
- **Consent "Bad origin" fix (09bcccf):** the `no-referrer` policy made browsers send `Origin: null`. The consent page now uses `same-origin`, and the check also accepts `Sec-Fetch-Site: same-origin`. The CSRF token is still required.
- **MCP end-to-end test: 50 of 50 passed.** This covers:
  - discovery, registration, PKCE (a wrong verifier is rejected) and refresh
  - forged tokens and tokens for another site are rejected
  - consent POST without an Origin is refused
  - unknown app schemes are rejected
  - oversized batches are refused
  - all 40 tools work against real data
  - every write tool previews first
  - confirm without its token, or with a token from a different action, is ignored, while the matching token runs
  - a newsletter test can only go to yourself
- **Shipping rules:** dispatching a paid-but-unmade order is refused, and so is changing an already-delivered one.
- **Type check:** passes. A production `next build` of the branch also succeeds.

---

## 5. Still open (by priority)

1. ~~Apply the migration (A)~~ done. Revoke the Alibaba key (B).
2. ~~`MCP_SECRET` on staging (C)~~ done. Before launch: a live `MCP_SECRET`, `TRACKING_SECRET` and a stronger `CRON_SECRET`.
3. ~~Rate limiting (D)~~ done. Optional: Turnstile on the booking and builder forms (needs a site key from the Cloudflare dashboard).
4. Require the booking link token for guest consents and intakes.
5. Move `order_journeys.costs` and `events` details out of customer-readable tables.
6. Delete `/api/shopify/callback`; lengthen builder share codes.
