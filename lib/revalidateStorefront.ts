import "server-only";
import { revalidateTag } from "next/cache";
import { SHOPIFY_TAG } from "@/lib/shopify/client";

// Refresh every storefront page backed by Shopify product data (fashion, medical,
// product pages, home). Call after any admin write that changes what the store
// should show, so the change appears on the next page load instead of waiting out
// the 5-minute ISR window. Safe to call from route handlers.
export function revalidateStorefront() {
  try {
    revalidateTag(SHOPIFY_TAG);
  } catch {
    /* revalidateTag throws outside a request scope; ignore defensively */
  }
}
