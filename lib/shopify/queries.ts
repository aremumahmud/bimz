// GraphQL documents + raw Storefront types for the Bimz storefront.

// Present prices in the buyer market's currency. The store's BASE currency is CAD;
// Shopify Markets converts to the market currency (USD for the US) at its live rate,
// so these are real converted amounts — not CAD numbers relabelled as USD. Override
// the market with SHOPIFY_PRESENTMENT_COUNTRY (an ISO country code, e.g. US, CA, GB).
const MARKET_COUNTRY = (process.env.SHOPIFY_PRESENTMENT_COUNTRY || "US").toUpperCase().replace(/[^A-Z]/g, "") || "US";
const IN_CONTEXT = `@inContext(country: ${MARKET_COUNTRY})`;

export const PRODUCT_FRAGMENT = /* GraphQL */ `
  fragment ProductCard on Product {
    id
    handle
    title
    description
    productType
    tags
    availableForSale
    priceRange {
      minVariantPrice { amount currencyCode }
    }
    featuredImage { url altText width height }
    images(first: 8) { edges { node { url altText width height } } }
    # Cover fallback for video-only listings: the first media item's thumbnail.
    coverMedia: media(first: 1) { nodes { mediaContentType previewImage { url } } }
    options { name values }
    variants(first: 40) {
      edges {
        node {
          id
          title
          availableForSale
          selectedOptions { name value }
          price { amount currencyCode }
          image { url altText }
        }
      }
    }
    matchMf: metafield(namespace: "bimz", key: "match") { value }
    whyMf: metafield(namespace: "bimz", key: "why") { value }
    consMf: metafield(namespace: "bimz", key: "cons") { value }
    confMf: metafield(namespace: "bimz", key: "conf") { value }
    colourMf: metafield(namespace: "bimz", key: "colour") { value }
    textureMf: metafield(namespace: "bimz", key: "texture") { value }
    lengthMf: metafield(namespace: "bimz", key: "length") { value }
  }
`;

export const ALL_PRODUCTS_QUERY = /* GraphQL */ `
  ${PRODUCT_FRAGMENT}
  query AllProducts($cursor: String) ${IN_CONTEXT} {
    products(first: 250, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges { node { ...ProductCard } }
    }
  }
`;

export const PRODUCT_BY_HANDLE_QUERY = /* GraphQL */ `
  ${PRODUCT_FRAGMENT}
  query ProductByHandle($handle: String!) ${IN_CONTEXT} {
    product(handle: $handle) {
      ...ProductCard
      # Photos + videos in the merchant's gallery order (product page only; lists stay light).
      media(first: 20) {
        nodes {
          mediaContentType
          ... on Video { id alt sources { url mimeType height } previewImage { url } }
          ... on MediaImage { id image { url altText } }
        }
      }
    }
  }
`;

export const COLLECTION_PRODUCTS_QUERY = /* GraphQL */ `
  ${PRODUCT_FRAGMENT}
  query CollectionProducts($handle: String!, $cursor: String) ${IN_CONTEXT} {
    collection(handle: $handle) {
      handle
      title
      products(first: 250, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        edges { node { ...ProductCard } }
      }
    }
  }
`;

// ── Raw Storefront types ────────────────────────────────────────────────
export type Money = { amount: string; currencyCode: string };
export type ShopifyImage = { url: string; altText: string | null; width?: number; height?: number };

export type ShopifyMedia = {
  mediaContentType: string;
  id?: string;
  alt?: string | null;
  sources?: { url: string; mimeType: string; height?: number }[];
  previewImage?: { url: string } | null;
  image?: { url: string; altText: string | null } | null;
};

export type ShopifyVariant = {
  id: string;
  title: string;
  availableForSale: boolean;
  selectedOptions: { name: string; value: string }[];
  price: Money;
  image?: ShopifyImage | null;
};

export type ShopifyProduct = {
  id: string;
  handle: string;
  title: string;
  description: string;
  productType: string;
  tags: string[];
  availableForSale: boolean;
  priceRange: { minVariantPrice: Money };
  featuredImage: ShopifyImage | null;
  images: { edges: { node: ShopifyImage }[] };
  options: { name: string; values: string[] }[];
  variants: { edges: { node: ShopifyVariant }[] };
  coverMedia?: { nodes: { mediaContentType: string; previewImage?: { url: string } | null }[] };
  /** Only on PRODUCT_BY_HANDLE_QUERY. Non-video media come back as bare { mediaContentType }. */
  media?: { nodes: ShopifyMedia[] };
  matchMf?: { value: string } | null;
  whyMf?: { value: string } | null;
  consMf?: { value: string } | null;
  confMf?: { value: string } | null;
  colourMf?: { value: string } | null;
  textureMf?: { value: string } | null;
  lengthMf?: { value: string } | null;
};

export type ProductsResponse = {
  products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; edges: { node: ShopifyProduct }[] };
};
export type ProductResponse = { product: ShopifyProduct | null };
export type CollectionResponse = {
  collection: {
    handle: string;
    title: string;
    products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; edges: { node: ShopifyProduct }[] };
  } | null;
};
