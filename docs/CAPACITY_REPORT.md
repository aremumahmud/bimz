# Staging load test and scaling plan

**Date:** 10 Dec 2026. **Target:** `https://staging-qa-bimz.aremumahmud2003.workers.dev` (branch `staging-qa`). **Script:** [scripts/load-test.k6.js](../scripts/load-test.k6.js).

## In short

Staging starts failing at about **10 visitors loading pages at the same time**. At 25 or more, **4 to 6 pages in every 10 fail**. The errors come from Cloudflare stopping the Worker for using too much CPU or memory (`error code: 1102`), plus plain `Internal Server Error` responses from the app. Even fully static pages such as the colour guide fail. The Supabase database is not the problem: static files (`/favicon.ico`) never failed, and the guide pages don't touch the database.

The two most likely causes, both cheap to fix:

1. **The Worker plan limits.** The free Workers plan allows only 10 ms of CPU per request. A Next.js page render often uses more than that, and more again when several renders share one isolate.
2. **No page cache is set up.** `open-next.config.ts` uses the defaults, so every response says `x-nextjs-cache: MISS`. Pages that were built in advance (home, guides, FAQ) are re-rendered on every visit.

## How the test was run

- k6 from Lagos, ramping from 10 to 25, 50 and 100 virtual users. Each user loads a random page, waits 1 second, and repeats. Each step lasted 1 minute.
- Pages tested: `/`, `/shop`, `/medical`, `/medical-support`, `/resources`, `/resources/colour-guide`, `/guide`, `/consult`, `/faq`, `/api/products`.
- GET requests only. Forms (POST) are limited to 10 per minute per IP, so one machine can only test the limiter, not capacity.
- As a control, `/cdn-cgi/trace` was timed too. Cloudflare answers it without running the app.

**Network caveat:** traffic from this machine goes to Cloudflare's Amsterdam data centre. The network alone took 0.75–1.7 s per request (median 1.26 s), so the times below are slower than a US customer would see. The **error rates are real**, because they are status codes sent by the server.

## Results

| Visitors at once | Pages requested | Failed | Kind of failure | Median time (successful pages) | 95th percentile |
|---|---|---|---|---|---|
| 10 | 169 | **5%** | 1102 (CPU/memory limit) | 1.2 s | 7.1 s |
| 25 | 508 | **40%** | 500 + 1102 | 1.5 s | 5.8 s |
| 50 | 790 | **54%** | 500 + 1102 | 2.3 s | 8.9 s |
| 100 | 1,386 | **59%** | 500 + 1102 + timeouts | 3.6 s | 16.3 s |

- Successful pages went from about 3 per second to about 9.5 per second as load rose, so the site is not hitting a hard ceiling. Individual requests are being stopped.
- Bursts showed the same pattern. With 30 requests at once to `/shop`, 22 failed. With 40 to `/faq`, 18 failed. With 40 to `/favicon.ico`, which is served as a static file without the Worker, none failed.
- Every page failed at about the same rate, including the static guide page and `/api/products`.

**What this means for launch:** a small marketing push, such as an Instagram post sending 20–30 people to the site within a minute, would show many of them an error page.

## Update, 10 Dec: steps 2 and 3 done (commit on `staging-qa`)

- **Page cache on.**
  - Uses R2 bucket `bimz-next-cache` with a regional cache in front, D1 `bimz-next-tag-cache` for `revalidateTag`, and an in-memory queue.
  - No Durable Objects, because they would turn off preview URLs (staging).
  - The two resources were created in the Cloudflare account; the D1 `revalidations` table is created.
- **Middleware skips Supabase when there's no `sb-…-auth-token` cookie.** `/admin` without one goes straight to `/login`.
- **Local results, same build and same k6 script:**
  - Before the cache: no app errors, but 9% of requests timed out on a single local process. Median 100 ms.
  - After the cache: **0 errors out of 9,824 pages**, about 4× the throughput. Median **45 ms**, 95th percentile 235 ms. Every page reports `x-nextjs-cache: HIT`.
  - Before, one warm page took about 28 ms of CPU, which is over the Free plan's 10 ms limit. This supports the plan limit as the cause of the 1102s on staging.
- **Staging after the change** (commit 686b6b1, same script, same machine in Lagos, still on the current Workers plan):

  | Visitors at once | Failed before | Failed after | Median before | Median after |
  |---|---|---|---|---|
  | 10 | 5% | **0%** | 1.2 s | **0.37 s** |
  | 25 | 40% | **0%** | 1.5 s | **0.52 s** |
  | 50 | 54% | **0.4%** (timeouts) | 2.3 s | **0.92 s** |
  | 100 | 59% | **4.7%** | 3.6 s | 3.7 s |

  - At 100, 29 of the 40 failures were timeouts on this machine's own connection: the network-only control slowed down too. The rest were 9 × 1102 and 2 × 500.
  - Those 11 server errors are what Workers Paid should remove.
- **Still to do:**
  - Step 1 (Workers plan) is your call in the dashboard.
  - So the cache is filled at deploy instead of on first visit, set the Workers Builds commands to `npx opennextjs-cloudflare deploy` (production branch) and `npx opennextjs-cloudflare upload` (other branches). Plain `wrangler deploy` or `wrangler versions upload` still works; the cache then fills on first visit.
  - Re-test staging once it's built.

## Update, 12 Dec: shop pages read Shopify live again (commit fd2fa92)

**What went wrong.** The page cache caused stale data on staging: old prices and photos, and Draft products that still showed.

- OpenNext refreshes a stale entry in the background through the `WORKER_SELF_REFERENCE` service binding.
- That binding always reaches the **production deployment** of the `bimz` Worker, never a preview version such as staging.
- So staging's cached copies were never refreshed.

**What changed.**
- These pages are now `force-dynamic`: home, `/shop`, `/fashion`, `/medical`, `/toppers`, `/accessories`, `/product/[slug]`, `/guide` and `/api/products` (search).
- `shopifyFetch` now defaults to `no-store`.
- Guides, resources, FAQ and other content pages stay cached.

**Cost.** Shop pages use CPU on every visit again, which makes Workers Paid (step 1) more important.

**Possible follow-up for production only.** Once on the live domain, catalogue pages could be cached again, using a Durable Object queue plus a Shopify `products/update` webhook that calls `revalidateTag`. Durable Objects turn off preview URLs, so staging would need its own Worker.

## How to scale (in order)

1. **Check the Workers plan and move to Workers Paid ($5/month) if it's on Free.** *(5 minutes. Fixes most of it.)*
   - Paid allows up to 30 s of CPU per request (configurable), compared with 10 ms on Free.
   - After upgrading, add `"limits": { "cpu_ms": 30000 }` to `wrangler.jsonc` if you want the limit set explicitly.
   - The plan is shown in Cloudflare → Workers & Pages → Plans.

2. **Turn on the OpenNext cache.** *(Half a day.)*
   - Use an R2 bucket for the incremental cache, plus the regional cache in front of it. Durable Objects or D1 handle on-demand revalidation.
   - Prebuilt pages are then served from cache rather than re-rendered, which cuts CPU per visit by a large factor. The same setup also lets the 300-second `s-maxage` already on pages work as intended.
   - Change `open-next.config.ts` to use `r2IncrementalCache`, wrapped in `withRegionalCache`. Add an R2 bucket binding `NEXT_INC_CACHE_R2_BUCKET` in `wrangler.jsonc`.

3. **Skip the Supabase session check for visitors who aren't signed in.** *(1 hour.)*
   - `middleware.ts` builds a Supabase client and calls `auth.getUser()` on every page.
   - If there is no `sb-…-auth-token` cookie, return `NextResponse.next()` straight away. Most shoppers aren't signed in.

4. **Cache `/api/products` and Shopify calls.** *(1–2 hours.)*
   - Send `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`, or use `fetch(..., { next: { revalidate: 60 } })` so the product list isn't fetched from Shopify on every request.

5. **Put the site on its real domain, behind Cloudflare's cache, with a Cache Rule for public pages.**
   - `*.workers.dev` preview URLs get no zone caching.
   - On `bimzhair.com`, a Cache Rule can serve marketing pages without running the Worker.

6. **Re-run the test from the US after steps 1–3.**
   - Run `k6 run scripts/load-test.k6.js`, ideally from a US server or k6 Cloud, close to Houston customers.
   - Target: under 1% errors at 100 visitors at once, and a median under 500 ms.

Supabase is fine for now. It is only called for signed-in pages, forms and the rate limiter. Check its connection and CPU charts once real traffic arrives.

## Not tested

- Forms and checkout under load (limited per IP by design).
- Signed-in and admin pages (can't sign in as a test user without your approval).
- The live site. Only staging was tested.
