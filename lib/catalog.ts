// Product catalog — now backed live by Shopify (see lib/shopify/*).
// Server-only: these accessors call the Storefront API. Client components that
// need product data should hit /api/products instead of importing this module.
import "server-only";
import { cache } from "react";
import { shopifyFetch } from "@/lib/shopify/client";
import {
  ALL_PRODUCTS_QUERY,
  COLLECTION_PRODUCTS_QUERY,
  PRODUCT_BY_HANDLE_QUERY,
  type CollectionResponse,
  type ProductResponse,
  type ProductsResponse,
  type ShopifyProduct,
} from "@/lib/shopify/queries";
import { toCatalogProduct } from "@/lib/shopify/map";

export type ProductVariant = {
  merchandiseId: string; // gid://shopify/ProductVariant/…
  title: string;
  availableForSale: boolean;
  price: number;
  selectedOptions: { name: string; value: string }[];
  image?: string;
};

export type ProductOption = { name: string; values: string[] };

export type ProductVideo = { id: string; alt?: string; poster?: string; sources: { url: string; type: string }[] };

export type CatalogProduct = {
  slug: string; // Shopify handle
  category: "medical" | "fashion";
  name: string;
  description?: string;
  price: number | null; // min variant price, in the market presentment currency (see queries.ts @inContext)
  currency: "CAD" | "USD";
  priceNote: string;
  availableForSale?: boolean;
  length?: string;
  meta?: string;
  images: string[];
  /** Shopify-hosted product videos (product page only), shown after the photos. */
  videos?: ProductVideo[];
  /** True when the only "photo" is a video's thumbnail (video-only listing). */
  coverIsVideo?: boolean;
  /** Product page gallery in Shopify's media order: photo URLs and videos mixed. */
  gallery?: ({ kind: "image"; src: string } | { kind: "video"; video: ProductVideo })[];
  /** Raw Shopify tags + product type — used by the shop search/filter engine. */
  tags?: string[];
  productType?: string;
  options?: ProductOption[];
  variants?: ProductVariant[];
  // medical editorial extras (from bimz metafields)
  colour?: string;
  texture?: string;
  cons?: string;
  match?: string;
  why?: string;
  conf?: string;
};

/** The Shopify collection that marks medical / hair-loss pieces. */
const MEDICAL_COLLECTION = process.env.SHOPIFY_MEDICAL_COLLECTION || "medical";

/** Whole catalogue; deduped per request (pages often ask for it twice). */
const fetchAllShopifyProducts = cache(async (): Promise<ShopifyProduct[]> => {
  const out: ShopifyProduct[] = [];
  let cursor: string | null = null;
  do {
    const data: ProductsResponse = await shopifyFetch<ProductsResponse>({
      query: ALL_PRODUCTS_QUERY,
      variables: { cursor },
    });
    out.push(...data.products.edges.map((e) => e.node));
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (cursor);
  return out;
});

async function fetchCollectionProducts(handle: string): Promise<ShopifyProduct[]> {
  const out: ShopifyProduct[] = [];
  let cursor: string | null = null;
  do {
    const data: CollectionResponse = await shopifyFetch<CollectionResponse>({
      query: COLLECTION_PRODUCTS_QUERY,
      variables: { handle, cursor },
    });
    if (!data.collection) return out; // collection doesn't exist yet
    out.push(...data.collection.products.edges.map((e) => e.node));
    cursor = data.collection.products.pageInfo.hasNextPage ? data.collection.products.pageInfo.endCursor : null;
  } while (cursor);
  return out;
}

/** Toppers and accessories (wig caps, grips…) are part of the Medical shop,
 *  wherever they sit in Shopify — identified by tag or product type. */
function isMedicalOnlyType(p: ShopifyProduct): boolean {
  const tags = p.tags.map((t) => t.toLowerCase());
  const type = (p.productType || "").toLowerCase();
  return tags.includes("toppers") || tags.includes("accessories") || type.startsWith("topper") || type.startsWith("accessor");
}

/** Medical = in the Shopify "medical" collection, or a topper / accessory. */
function categoryOf(p: ShopifyProduct, medical: Set<string>): "medical" | "fashion" {
  return medical.has(p.handle) || isMedicalOnlyType(p) ? "medical" : "fashion";
}

/** Handles that belong to the medical collection (empty set only if the
 *  collection doesn't exist). A failed lookup is retried once and then thrown:
 *  falling back to an empty set used to file every medical piece under Fashion. */
const medicalHandleSet = cache(async (): Promise<Set<string>> => {
  let meds: ShopifyProduct[];
  try {
    meds = await fetchCollectionProducts(MEDICAL_COLLECTION);
  } catch {
    meds = await fetchCollectionProducts(MEDICAL_COLLECTION);
  }
  return new Set(meds.map((p) => p.handle));
});

export async function getAllProducts(): Promise<CatalogProduct[]> {
  const [all, medical] = await Promise.all([fetchAllShopifyProducts(), medicalHandleSet()]);
  return all.map((p) => toCatalogProduct(p, categoryOf(p, medical)));
}

export async function getProduct(handle: string): Promise<CatalogProduct | undefined> {
  const [data, medical] = await Promise.all([
    shopifyFetch<ProductResponse>({ query: PRODUCT_BY_HANDLE_QUERY, variables: { handle } }),
    medicalHandleSet(),
  ]);
  if (!data.product) return undefined;
  return toCatalogProduct(data.product, categoryOf(data.product, medical));
}

export async function getProductsByCategory(category: "medical" | "fashion"): Promise<CatalogProduct[]> {
  // One pass over the whole catalogue so toppers/accessories land in Medical
  // even when they aren't in the Shopify "medical" collection.
  const [all, medical] = await Promise.all([fetchAllShopifyProducts(), medicalHandleSet()]);
  return all.filter((p) => categoryOf(p, medical) === category).map((p) => toCatalogProduct(p, category));
}

/** Products in a specific Shopify collection (for collection-driven nav sections). */
export async function getCollection(handle: string): Promise<CatalogProduct[]> {
  const [items, medical] = await Promise.all([fetchCollectionProducts(handle), medicalHandleSet()]);
  return items.map((p) => toCatalogProduct(p, categoryOf(p, medical)));
}

export async function getAllSlugs(): Promise<string[]> {
  const all = await fetchAllShopifyProducts();
  return all.map((p) => p.handle);
}

export { formatPrice } from "@/lib/format";
