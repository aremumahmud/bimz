# HIPAA plan: moving patient data under a BAA

**Date:** 10 Dec 2026. **Status:** a plan for discussion, not legal advice. Have a healthcare privacy lawyer confirm step 0 before spending money.

## In short

- **Firestore can be covered by Google's BAA, but moving to it is the most expensive way to get there.**
  - The app has 93 files and about 364 queries written for Postgres.
  - It relies on row-level security, triggers, column permissions, and a unique index that prevents double bookings.
  - None of these exist in Firestore, so they would all have to be rebuilt.
- **Keeping Postgres gives the same BAA for far less work.** Either:
  - **Supabase's HIPAA add-on** (smallest change), or
  - **Google Cloud SQL for PostgreSQL** (if you want everything under one Google BAA).
- **Cloudflare is the harder question.** Every form, including intake, insurance and consents, passes through the Cloudflare Worker. That makes Cloudflare a business associate. Cloudflare only signs BAAs with **Enterprise** customers, and it's unclear whether Workers is covered. To keep Cloudflare on a normal plan, the patient-data parts of the site have to run somewhere that *is* covered.
- **The database is only one piece.** Patient data also reaches:
  - email (Resend: no BAA),
  - AI (Alibaba Qwen: no BAA),
  - the MCP connector (consumer Claude or ChatGPT),
  - Shopify,
  - the Bimz email inbox.
  
  All of these need fixing whichever database you pick.

## Step 0: confirm HIPAA applies (1 week, lawyer)

Bimz is a HIPAA "covered entity" if it bills insurance electronically, or uses a clearinghouse to do so, for cranial prostheses. The `/insurance-billing` form (member ID, group number, prescription, physician NPI) suggests it does or will. If Bimz only gives customers a receipt to claim themselves, HIPAA may not apply directly. Even then:

- **Texas** (HB 300 / Texas Medical Records Privacy Act) covers *anyone* who handles health information about Texans. It also requires staff training.
- **The FTC Health Breach Notification Rule** and **Washington's My Health My Data Act** can apply to non-HIPAA businesses.

Either way, the technical work below is the same. Only the paperwork changes.

## What patient data we hold today

Taken from a review of the code; details are in the appendix.

| Where | What |
|---|---|
| `form_submissions` | Intake (hair-loss cause, treatment dates, scalp sensitivity, allergies, prescription), staff medical assessments with signatures, builder requests marked "medical" |
| `consents` | Insurance plan, member and group numbers, date of birth, disclosure authorisations, signatures, IP addresses |
| `profiles.data` | The client's whole profile, including diagnosis, physician name, phone and NPI, and insurance |
| `bookings`, `consultation_prep`, `aftercare`, `configurations`, `events`, `messages` | Medical flag, free-text notes, prep answers, scalp photos, aftercare replies |
| Storage `bimz-uploads` | Prep and builder photos (private, signed URLs) |
| Browser localStorage | A guest's profile, including diagnosis and insurance fields |

## Who sees it, and the fix for each

| Vendor | Patient data it sees | Signs a BAA? | Fix |
|---|---|---|---|
| Supabase (DB, auth, storage) | Everything | Yes, Team plan ($599/mo) + HIPAA add-on (reported ~$350/mo; confirm) | Option A: upgrade. Option B: move to Google Cloud |
| Cloudflare Workers | Every request body and page | Enterprise only; Workers coverage unconfirmed | See "Cloudflare" below |
| Resend (email) | Booking emails ("Medical / hair-loss" focus, client notes), builder emails marked medical | No | Remove health details from emails (send "you have a new booking, view it in admin"). Or switch to Amazon SES (AWS BAA), Paubox, or Google Workspace sending |
| Bimz inbox (`BIMZ_REQUESTS_EMAIL`) | Whatever the emails contain | Google Workspace / Microsoft 365 can sign one | Sign the Workspace BAA if it's Google, and keep health details out of emails anyway |
| Alibaba DashScope / Qwen (chat, consultation brief, admin assistant, voice) | Booking notes, medical flag, client names, anything typed in chat | No | Move to an AI provider that signs a BAA: Vertex AI Gemini (under the Google Cloud BAA) or the Anthropic API with a BAA. Until then, stop sending notes and medical flags to Qwen. Also revoke the leaked key (item B) |
| MCP connector (Claude.ai / ChatGPT) | Full intake answers and consents (`get_consultation`, `get_client_forms`) | Only on business or enterprise plans with a BAA | Until a BAA is in place, remove health and insurance fields from MCP tool results; show "open in admin" instead |
| Shopify | Orders for medical products, staff notes on draft orders | No | Keep it to the purchase itself. No diagnosis or medical notes in order notes or line titles |
| Gemini / Lovable image API (`/api/render`) | Wig style only | — | No change |
| Public `bimz-reviews` bucket | Review photos (people may mention hair loss) | — | Get explicit consent on the review form (already partly in place) |

## Database: choose one

| | **A. Supabase + HIPAA add-on** | **B. Google Cloud SQL (Postgres)** | **C. Firestore** |
|---|---|---|---|
| Code changes | Almost none | Small: connection, auth and storage swap | Rewrite of the whole data layer |
| Keeps RLS, triggers, SQL, double-booking index | Yes | Yes (except auth triggers) | No; rebuild in code or security rules |
| Auth | Supabase Auth (covered) | Identity Platform (covered); **not** plain Firebase Auth | Identity Platform |
| Storage | Supabase Storage (covered) | Cloud Storage (covered) | Cloud Storage |
| Rough effort | 1–2 days plus settings | 2–3 weeks | 6–10 weeks |
| Monthly cost, roughly | ~$950 + compute | ~$50–150 for a small Cloud SQL instance, plus Identity Platform per user | Pay per read and write; low at our size |
| Best if | You want to be covered soonest | You want one Google BAA for database, AI (Vertex) and email (Workspace) | Rarely worth it here |

**Recommendation:** **A** if speed matters more than monthly cost. **B** if you are already set on Google: it gives you the Google BAA you wanted without rewriting 364 queries for Firestore. Choose **C** only if you have another reason to want Firestore, such as realtime mobile apps.

## Cloudflare: three ways to keep it

1. **Cloudflare Enterprise with a BAA.** Keeps everything as it is. Ask Cloudflare sales for a quote, and get written confirmation that **Workers, R2 and the rate limiter** are covered services. Typically the most expensive option.
2. **Split the site** (recommended if Enterprise is too expensive).
   - Cloudflare keeps the public shop, marketing pages, guides and resources. None of these handle patient data.
   - A covered host runs the patient-data parts on a separate subdomain, e.g. `care.bimzhair.com`: intake, consents, insurance, prep, aftercare, medical booking, admin and MCP.
   - The covered host is Google Cloud Run under the Google BAA. It runs the same Next.js app from this repo as a Docker build.
   - Set that subdomain's DNS record to **DNS only (grey cloud)**. If it is proxied, Cloudflare still sees the traffic in plain text.
3. **Move the whole app to Cloud Run** and keep Cloudflare only for DNS. This is the simplest to run, but you lose Workers.

## Migration plan (option A or B, plus the Cloudflare split)

**Phase 1: stop the leaks (week 1, no BAA needed)**

1. Remove health details from all emails. They should only say "New booking: view in admin."
   - Affected files: `lib/bookingEmails.ts`, `app/api/builds/request`, `lib/pipelineEmails.ts`.
2. Stop sending booking notes and the medical flag to Qwen, in `lib/admin/journeyActions.ts` and `lib/ai/assistant.ts`. Turn off the voice assistant for medical clients.
3. Remove health and insurance fields from MCP tool results.
4. Stop saving the guest profile's diagnosis and insurance fields in localStorage. Keep them only after sign-in.
5. Turn on MFA for staff accounts.
6. Revoke the leaked Alibaba key.

**Phase 2: paperwork (weeks 1–3, alongside phase 1)**

7. Confirm with the lawyer whether HIPAA applies (step 0).
8. Sign BAAs: either Supabase (A) or Google Cloud (B); Google Workspace for the inbox; and the AI provider.
9. Write the basics: a risk assessment, privacy and security policies, a breach procedure, staff training (also needed for Texas HB 300), and a list of vendors with their BAAs.

**Phase 3: move the data (option A: days; option B: weeks 3–6)**

10. **Option A:**
    - Upgrade to the Team plan, then enable the HIPAA add-on.
    - Turn on point-in-time recovery and SSL enforcement, and check that network restrictions are set.
    - Supabase marks the project HIPAA once its checks pass.
11. **Option B:**
    - Create a GCP project, accept the BAA in the console, and use **covered products only**: Cloud SQL Postgres, Identity Platform, Cloud Storage, Cloud Run, Secret Manager, Vertex AI.
    - Restore the Postgres schema from the `supabase/migrations` files.
    - Replace `auth.uid()` and `auth.users` in RLS and triggers. The app can set the user ID per request, or enforce checks in server code (most writes already go through the server with the service role).
    - Replace `supabase-js` calls with a Postgres client (e.g. `postgres` or Drizzle) behind the existing helper files, starting with `lib/supabase/admin.ts`, which 73 files use.
    - Copy storage files to Cloud Storage and keep signed URLs.
    - Move users to Identity Platform. Password hashes can be imported, so users won't need to reset.
    - Rehearse on a copy first, then do a short cutover in a quiet window.

**Phase 4: the Cloudflare split (weeks 4–6)**

12. Deploy the same app to Cloud Run at `care.bimzhair.com` (DNS only).
13. Point the patient-data links at `care.`: intake, consents, insurance, photo authorisation, prep, aftercare, the booking page when it's medical, and `/admin` and `/api/mcp`. Cloudflare redirects those paths there.
14. Lock it down:
    - Cloud Run allows only `care.` traffic.
    - Audit logs are on.
    - Logs must not include request bodies.

**Phase 5: check (week 6–7)**

15. Re-run the data-flow review and confirm no patient data reaches a vendor without a BAA.
16. Do a test breach drill: who is told, and within what time.
17. Write down what was done, so there is a record.

## Things to decide

- A, B or C for the database (recommended: A for speed, B for one Google BAA).
- Cloudflare: Enterprise, split, or move.
- AI provider for the admin assistant and briefs (Vertex AI or Anthropic API with a BAA).
- Whether Bimz bills insurance itself, which decides step 0.

## Appendix: data-flow details

Taken from the code on `staging-qa`:

- **Intake** (`/api/intake`) stores health answers in `form_submissions`.
- **Insurance, disclosure and cranial-prosthesis consents** (`/api/consent`) store in `consents`.
- **Staff medical assessment** (`/api/admin/forms`).
- **Prep form** (`/api/prepare/*`) stores answers and up to 10 photos.
- **Aftercare** replies (`/api/aftercare/submit`).
- **Booking** (`/api/booking`): medical flag and free-text note.
- **Chat** (`/api/chat`): not stored, but sent to Qwen.
- **MCP:** `get_consultation` and `get_client_forms` return intake answers and consents.
- **Sign-in:** Supabase Auth (email and password, Google). Staff are identified by `profiles.role`.
