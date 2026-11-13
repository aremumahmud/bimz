import "server-only";
import { shopifyAdminFetch } from "./adminClient";

// Product CRUD via the Shopify Admin API (store is the source of truth; the
// storefront reflects edits after ISR revalidate). Token has write_products.

const gid = (id: string) => (id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`);
const numId = (gid: string) => gid.split("/").pop() ?? gid;

export type AdminProductRow = {
  id: string;
  title: string;
  status: string;
  productType: string | null;
  tags: string[];
  totalInventory: number | null;
  image: string | null;
  minPrice: number;
  currency: string;
};

// Newest first (reverse CREATED_AT) so a just-added product is at the top of the
// list — not buried alphabetically. `tags` is fetched so the list can badge
// medical vs fashion without an extra per-product query.
const LIST = /* GraphQL */ `
  query AdminProducts($q: String, $cursor: String) {
    products(first: 50, after: $cursor, query: $q, sortKey: CREATED_AT, reverse: true) {
      pageInfo { hasNextPage endCursor }
      edges { node {
        id title status productType tags totalInventory
        featuredImage { url }
        priceRangeV2 { minVariantPrice { amount currencyCode } }
      } }
    }
  }
`;

export async function listProducts(query?: string): Promise<AdminProductRow[]> {
  const out: AdminProductRow[] = [];
  let cursor: string | null = null;
  do {
    const data: {
      products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; edges: { node: RawList }[] };
    } = await shopifyAdminFetch(LIST, { q: query || null, cursor });
    for (const { node: n } of data.products.edges) {
      out.push({
        id: numId(n.id),
        title: n.title,
        status: n.status,
        productType: n.productType,
        tags: n.tags ?? [],
        totalInventory: n.totalInventory,
        image: n.featuredImage?.url ?? null,
        minPrice: Number(n.priceRangeV2?.minVariantPrice?.amount ?? 0),
        currency: n.priceRangeV2?.minVariantPrice?.currencyCode ?? "CAD",
      });
    }
    cursor = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
    if (query) break; // one page is plenty for a search
  } while (cursor && out.length < 250);
  return out;
}

type RawList = {
  id: string;
  title: string;
  status: string;
  productType: string | null;
  tags: string[] | null;
  totalInventory: number | null;
  featuredImage: { url: string } | null;
  priceRangeV2: { minVariantPrice: { amount: string; currencyCode: string } } | null;
};

const COLLECTION_BY_HANDLE = /* GraphQL */ `
  query CollectionByHandle($q: String!) {
    collections(first: 1, query: $q) { edges { node { id handle } } }
  }
`;

/** Resolve a collection's gid from its handle (e.g. "medical"). Null if absent. */
export async function resolveCollectionId(handle: string): Promise<string | null> {
  const data = await shopifyAdminFetch<{ collections: { edges: { node: { id: string; handle: string } }[] } }>(
    COLLECTION_BY_HANDLE,
    { q: `handle:${handle}` },
  );
  const node = data.collections.edges.find((e) => e.node.handle === handle)?.node ?? data.collections.edges[0]?.node;
  return node?.id ?? null;
}

export type ProductVariantPick = {
  productId: string;
  productTitle: string;
  image: string | null;
  variantId: string; // gid://shopify/ProductVariant/...
  variantTitle: string;
  price: string;
  currency: string;
  sku: string | null;
  available: number | null;
};

const SEARCH = /* GraphQL */ `
  query ProductSearch($q: String) {
    products(first: 12, query: $q, sortKey: TITLE) {
      edges { node {
        id title featuredImage { url }
        priceRangeV2 { minVariantPrice { currencyCode } }
        variants(first: 25) { edges { node { id title price sku inventoryQuantity } } }
      } }
    }
  }
`;

/** Search products and flatten to pickable variant rows (for order creation). */
export async function searchProductVariants(query: string): Promise<ProductVariantPick[]> {
  const data = await shopifyAdminFetch<{
    products: {
      edges: {
        node: {
          id: string;
          title: string;
          featuredImage: { url: string } | null;
          priceRangeV2: { minVariantPrice: { currencyCode: string } } | null;
          variants: { edges: { node: { id: string; title: string; price: string; sku: string | null; inventoryQuantity: number | null } }[] };
        };
      }[];
    };
  }>(SEARCH, { q: query || null });

  const out: ProductVariantPick[] = [];
  for (const { node: p } of data.products.edges) {
    const currency = p.priceRangeV2?.minVariantPrice?.currencyCode ?? "CAD";
    for (const { node: v } of p.variants.edges) {
      out.push({
        productId: numId(p.id),
        productTitle: p.title,
        image: p.featuredImage?.url ?? null,
        variantId: v.id,
        variantTitle: v.title,
        price: v.price,
        currency,
        sku: v.sku,
        available: v.inventoryQuantity,
      });
    }
  }
  return out;
}

export type AdminProductDetail = {
  id: string;
  title: string;
  descriptionHtml: string;
  status: string;
  productType: string | null;
  tags: string[];
  images: string[];
  variants: { id: string; title: string; sku: string | null; price: string; inventoryQuantity: number | null }[];
};

const GET = /* GraphQL */ `
  query AdminProduct($id: ID!) {
    product(id: $id) {
      id title descriptionHtml status productType tags
      images(first: 10) { edges { node { url } } }
      variants(first: 50) { edges { node { id title sku price inventoryQuantity } } }
    }
  }
`;

export async function getProductDetail(id: string): Promise<AdminProductDetail | null> {
  const data = await shopifyAdminFetch<{ product: RawDetail | null }>(GET, { id: gid(id) });
  const p = data.product;
  if (!p) return null;
  return {
    id: numId(p.id),
    title: p.title,
    descriptionHtml: p.descriptionHtml ?? "",
    status: p.status,
    productType: p.productType,
    tags: p.tags ?? [],
    images: p.images.edges.map((e) => e.node.url),
    variants: p.variants.edges.map((e) => ({
      id: e.node.id,
      title: e.node.title,
      sku: e.node.sku,
      price: e.node.price,
      inventoryQuantity: e.node.inventoryQuantity,
    })),
  };
}

type RawDetail = {
  id: string;
  title: string;
  descriptionHtml: string | null;
  status: string;
  productType: string | null;
  tags: string[];
  images: { edges: { node: { url: string } }[] };
  variants: { edges: { node: { id: string; title: string; sku: string | null; price: string; inventoryQuantity: number | null } }[] };
};

const UPDATE = /* GraphQL */ `
  mutation ProductUpdate($input: ProductInput!) {
    productUpdate(input: $input) { product { id } userErrors { field message } }
  }
`;

const VARIANTS_UPDATE = /* GraphQL */ `
  mutation VariantsUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) { userErrors { field message } }
  }
`;

export async function updateProduct(input: {
  id: string;
  title?: string;
  descriptionHtml?: string;
  status?: string;
  productType?: string;
  tags?: string[];
  collectionsToJoin?: string[];
  collectionsToLeave?: string[];
  variantPrices?: { id: string; price: string }[];
}): Promise<void> {
  const productInput: Record<string, unknown> = { id: gid(input.id) };
  if (input.title != null) productInput.title = input.title;
  if (input.descriptionHtml != null) productInput.descriptionHtml = input.descriptionHtml;
  if (input.status != null) productInput.status = input.status;
  if (input.productType != null) productInput.productType = input.productType;
  if (input.tags != null) productInput.tags = input.tags;
  if (input.collectionsToJoin?.length) productInput.collectionsToJoin = input.collectionsToJoin;
  if (input.collectionsToLeave?.length) productInput.collectionsToLeave = input.collectionsToLeave;

  const r1 = await shopifyAdminFetch<{ productUpdate: { userErrors: { message: string }[] } }>(UPDATE, { input: productInput });
  if (r1.productUpdate.userErrors.length) throw new Error(r1.productUpdate.userErrors.map((e) => e.message).join("; "));

  if (input.variantPrices?.length) {
    const r2 = await shopifyAdminFetch<{ productVariantsBulkUpdate: { userErrors: { message: string }[] } }>(VARIANTS_UPDATE, {
      productId: gid(input.id),
      variants: input.variantPrices.map((v) => ({ id: v.id, price: v.price })),
    });
    if (r2.productVariantsBulkUpdate.userErrors.length) throw new Error(r2.productVariantsBulkUpdate.userErrors.map((e) => e.message).join("; "));
  }
}

const PUBLICATIONS = /* GraphQL */ `query Publications { publications(first: 25) { edges { node { id name } } } }`;
const PUBLISH = /* GraphQL */ `
  mutation Publish($id: ID!, $input: [PublicationInput!]!) {
    publishablePublish(id: $id, input: $input) { userErrors { field message } }
  }
`;

// A product created via the Admin API is NOT published to any sales channel by
// default (status ACTIVE is separate from channel publication), so the storefront
// — which reads one channel via the Storefront token — can't see it. Publish the
// product to every sales channel, matching how the store's other products are set
// up. Best-effort: a single channel's requirement (e.g. Google) won't fail create.
export async function publishProductToSalesChannels(productId: string): Promise<{ published: string[]; errors: string[] }> {
  const pubs = await shopifyAdminFetch<{ publications: { edges: { node: { id: string; name: string } }[] } }>(PUBLICATIONS);
  const channels = pubs.publications.edges.map((e) => e.node);
  if (!channels.length) return { published: [], errors: ["No sales channels found."] };
  const published: string[] = [];
  const errors: string[] = [];
  // Publish per-channel so one channel's rejection doesn't block the others.
  for (const ch of channels) {
    try {
      const r = await shopifyAdminFetch<{ publishablePublish: { userErrors: { message: string }[] } }>(PUBLISH, {
        id: gid(productId),
        input: [{ publicationId: ch.id }],
      });
      if (r.publishablePublish.userErrors.length) errors.push(`${ch.name}: ${r.publishablePublish.userErrors.map((e) => e.message).join("; ")}`);
      else published.push(ch.name);
    } catch (e) {
      errors.push(`${ch.name}: ${String(e)}`);
    }
  }
  return { published, errors };
}

const CREATE = /* GraphQL */ `
  mutation ProductCreate($input: ProductInput!) {
    productCreate(input: $input) {
      product { id variants(first: 1) { edges { node { id } } } }
      userErrors { field message }
    }
  }
`;

export async function createProduct(input: {
  title: string;
  descriptionHtml?: string;
  status?: string;
  productType?: string;
  tags?: string[];
  collectionsToJoin?: string[];
}): Promise<{ id: string; defaultVariantId: string | null }> {
  const productInput: Record<string, unknown> = { title: input.title };
  if (input.descriptionHtml) productInput.descriptionHtml = input.descriptionHtml;
  if (input.status) productInput.status = input.status;
  if (input.productType) productInput.productType = input.productType;
  if (input.tags) productInput.tags = input.tags;
  if (input.collectionsToJoin?.length) productInput.collectionsToJoin = input.collectionsToJoin;

  const r = await shopifyAdminFetch<{
    productCreate: { product: { id: string; variants: { edges: { node: { id: string } }[] } } | null; userErrors: { message: string }[] };
  }>(CREATE, { input: productInput });
  if (r.productCreate.userErrors.length) throw new Error(r.productCreate.userErrors.map((e) => e.message).join("; "));
  const p = r.productCreate.product;
  if (!p) throw new Error("Shopify returned no product.");
  return { id: numId(p.id), defaultVariantId: p.variants.edges[0]?.node.id ?? null };
}

const STAGED = /* GraphQL */ `
  mutation StagedUploads($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { message }
    }
  }
`;
const CREATE_MEDIA = /* GraphQL */ `
  mutation CreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
    productCreateMedia(productId: $productId, media: $media) {
      media { ... on MediaImage { id } }
      mediaUserErrors { message }
    }
  }
`;

/** Upload an image file (Blob) to a product via Shopify staged uploads. */
export async function uploadProductImage(productId: string, file: Blob, filename: string, mime: string): Promise<void> {
  const staged = await shopifyAdminFetch<{
    stagedUploadsCreate: { stagedTargets: { url: string; resourceUrl: string; parameters: { name: string; value: string }[] }[]; userErrors: { message: string }[] };
  }>(STAGED, { input: [{ filename, mimeType: mime, resource: "IMAGE", httpMethod: "POST" }] });
  if (staged.stagedUploadsCreate.userErrors.length) throw new Error(staged.stagedUploadsCreate.userErrors.map((e) => e.message).join("; "));
  const target = staged.stagedUploadsCreate.stagedTargets[0];
  if (!target) throw new Error("No staged upload target.");

  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append("file", file, filename);
  const up = await fetch(target.url, { method: "POST", body: form });
  if (!up.ok) throw new Error(`Image upload failed (${up.status}).`);

  const attach = await shopifyAdminFetch<{ productCreateMedia: { mediaUserErrors: { message: string }[] } }>(CREATE_MEDIA, {
    productId: gid(productId),
    media: [{ originalSource: target.resourceUrl, mediaContentType: "IMAGE" }],
  });
  if (attach.productCreateMedia.mediaUserErrors.length) throw new Error(attach.productCreateMedia.mediaUserErrors.map((e) => e.message).join("; "));
}

const DELETE = /* GraphQL */ `
  mutation ProductDelete($input: ProductDeleteInput!) {
    productDelete(input: $input) { deletedProductId userErrors { field message } }
  }
`;

export async function deleteProduct(id: string): Promise<void> {
  const r = await shopifyAdminFetch<{ productDelete: { deletedProductId: string | null; userErrors: { message: string }[] } }>(DELETE, {
    input: { id: gid(id) },
  });
  if (r.productDelete.userErrors.length) throw new Error(r.productDelete.userErrors.map((e) => e.message).join("; "));
}
