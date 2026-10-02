// GraphQL documents + raw Storefront types for the Bimz storefront.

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
  query AllProducts($cursor: String) {
    products(first: 250, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges { node { ...ProductCard } }
    }
  }
`;

export const PRODUCT_BY_HANDLE_QUERY = /* GraphQL */ `
  ${PRODUCT_FRAGMENT}
  query ProductByHandle($handle: String!) {
    product(handle: $handle) { ...ProductCard }
  }
`;

export const COLLECTION_PRODUCTS_QUERY = /* GraphQL */ `
  ${PRODUCT_FRAGMENT}
  query CollectionProducts($handle: String!, $cursor: String) {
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
