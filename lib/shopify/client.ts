// Server-only Shopify Storefront API client.
//
// Reads the store domain + Storefront access token from env and issues GraphQL
// queries against the Storefront API. Never import this from a client component —
// the token is passed through the request header server-side.

const DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const TOKEN = process.env.SHOPIFY_STOREFRONT_API_TOKEN;
const VERSION = process.env.SHOPIFY_API_VERSION || "2024-10";

export function shopifyConfigured(): boolean {
  return Boolean(DOMAIN && TOKEN);
}

/** Cache tag on every storefront fetch, so an admin write can revalidate all
 *  product-backed pages at once via revalidateTag(SHOPIFY_TAG). */
export const SHOPIFY_TAG = "shopify-catalog";

export type ShopifyFetchOptions = {
  query: string;
  variables?: Record<string, unknown>;
  /** Cache window in seconds. Default 0 = always live (no-store): staging preview
   *  versions can't refresh a stale cache entry (the background refresh goes to the
   *  production deployment via WORKER_SELF_REFERENCE), so cached catalogue data
   *  went stale and Draft items lingered. Only pass >0 for data that may lag. */
  revalidate?: number;
  /** End customer's IP for server-side calls (cart/checkout). Without it every
   *  request looks like it comes from our one server IP and Shopify's bot
   *  protection throttles real shoppers together ("Throttled"). */
  buyerIp?: string;
};

/** Optional private Storefront token (recommended by Shopify for server-side use). */
const PRIVATE_TOKEN = process.env.SHOPIFY_STOREFRONT_PRIVATE_TOKEN;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GqlError = { message: string; extensions?: { code?: string } };
const isThrottle = (status: number, errors?: GqlError[]) =>
  status === 429 || status === 430 || Boolean(errors?.some((e) => e.extensions?.code === "THROTTLED" || /throttl/i.test(e.message)));

export async function shopifyFetch<T>({ query, variables, revalidate = 0, buyerIp }: ShopifyFetchOptions): Promise<T> {
  if (!DOMAIN || !TOKEN) {
    throw new Error("Shopify is not configured — set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_API_TOKEN.");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (PRIVATE_TOKEN) headers["Shopify-Storefront-Private-Token"] = PRIVATE_TOKEN;
  else headers["X-Shopify-Storefront-Access-Token"] = TOKEN;
  if (buyerIp) headers["Shopify-Storefront-Buyer-IP"] = buyerIp;

  // Retry throttled requests with backoff (0.5s, 1.2s, 2.5s) before giving up.
  const delays = [500, 1200, 2500];
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`https://${DOMAIN}/api/${VERSION}/graphql.json`, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
      // Keep the time-based window as a safety net, but also tag the entry so admin
      // writes can refresh it on demand (new/edited products show up immediately).
      // Tags only apply to cached fetches; a no-store fetch is already always fresh.
      next: revalidate > 0 ? { revalidate, tags: [SHOPIFY_TAG] } : undefined,
      cache: revalidate > 0 ? undefined : "no-store",
      });
    } catch (e) {
      // Network blip (DNS, reset connection): retry like a throttle, then give up.
      if (attempt < delays.length) { await sleep(delays[attempt]); continue; }
      throw e;
    }

    if (!res.ok) {
      if (isThrottle(res.status) && attempt < delays.length) {
        await sleep(delays[attempt]);
        continue;
      }
      const text = await res.text().catch(() => "");
      throw new Error(`Shopify HTTP ${res.status}: ${text.slice(0, 300)}`);
    }

    const json = (await res.json()) as { data?: T; errors?: GqlError[] };
    if (json.errors?.length) {
      if (isThrottle(res.status, json.errors) && attempt < delays.length) {
        await sleep(delays[attempt]);
        continue;
      }
      throw new Error(`Shopify GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    if (!json.data) throw new Error("Shopify returned no data");
    return json.data;
  }
}
