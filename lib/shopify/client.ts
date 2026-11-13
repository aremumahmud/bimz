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
  /** ISR revalidate window in seconds (default 300). Pass 0 to disable caching. */
  revalidate?: number;
};

export async function shopifyFetch<T>({ query, variables, revalidate = 300 }: ShopifyFetchOptions): Promise<T> {
  if (!DOMAIN || !TOKEN) {
    throw new Error("Shopify is not configured — set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_API_TOKEN.");
  }

  const res = await fetch(`https://${DOMAIN}/api/${VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": TOKEN,
    },
    body: JSON.stringify({ query, variables }),
    // Keep the time-based window as a safety net, but also tag the entry so admin
    // writes can refresh it on demand (new/edited products show up immediately).
    // Tags only apply to cached fetches; a no-store fetch is already always fresh.
    next: revalidate > 0 ? { revalidate, tags: [SHOPIFY_TAG] } : undefined,
    cache: revalidate > 0 ? undefined : "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    throw new Error(`Shopify GraphQL: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  if (!json.data) throw new Error("Shopify returned no data");
  return json.data;
}
