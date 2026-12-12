// Maps raw Shopify Storefront products into the app's CatalogProduct shape,
// so existing render code keeps working while data comes from Shopify.
import type { CatalogProduct, ProductOption, ProductVariant, ProductVideo } from "@/lib/catalog";
import type { ShopifyProduct } from "./queries";

const mf = (v?: { value: string } | null) => (v?.value ? v.value : undefined);

/** Length bucket used by the fashion "shop by length" grouping, derived from tags/type. */
function lengthLabel(p: ShopifyProduct): string | undefined {
  const tags = p.tags.map((t) => t.toLowerCase());
  if (tags.includes("extra long")) return "Extra long";
  if (tags.includes("long")) return "Long";
  if (tags.includes("mid")) return "Mid";
  if (tags.includes("short")) return "Short";
  if (tags.includes("toppers")) return "Toppers";
  if (tags.includes("accessories")) return "Accessories";
  return undefined;
}

export function toCatalogProduct(p: ShopifyProduct, category: "medical" | "fashion"): CatalogProduct {
  const variants: ProductVariant[] = p.variants.edges.map(({ node }) => ({
    merchandiseId: node.id,
    title: node.title,
    availableForSale: node.availableForSale,
    price: Number(node.price.amount),
    selectedOptions: node.selectedOptions,
    image: node.image?.url,
  }));

  // Skip the meaningless default "Title / Default Title" option.
  const options: ProductOption[] = p.options
    .filter((o) => !(o.name === "Title" && o.values.length === 1 && o.values[0] === "Default Title"))
    .map((o) => ({ name: o.name, values: o.values }));

  const images = p.images.edges.map((e) => e.node.url);
  // Shopify-hosted videos: MP4 first (plays everywhere), then HLS for Safari, best quality first.
  const toVideo = (m: NonNullable<ShopifyProduct["media"]>["nodes"][number]): ProductVideo => ({
      id: m.id ?? m.sources![0].url,
      alt: m.alt || undefined,
      poster: m.previewImage?.url,
      sources: [...m.sources!]
        .sort((a, b) => (a.mimeType === "video/mp4" ? 0 : 1) - (b.mimeType === "video/mp4" ? 0 : 1) || (b.height ?? 0) - (a.height ?? 0))
        .map((x) => ({ url: x.url, type: x.mimeType === "application/x-mpegURL" ? "application/vnd.apple.mpegurl" : x.mimeType })),
  });
  const mediaNodes = p.media?.nodes ?? [];
  const videos: ProductVideo[] = mediaNodes.filter((m) => m.mediaContentType === "VIDEO" && m.sources?.length).map(toVideo);
  // The gallery exactly as arranged in Shopify (photos and videos interleaved).
  type Slide = NonNullable<CatalogProduct["gallery"]>[number];
  const gallery: Slide[] = mediaNodes.flatMap((m): Slide[] =>
    m.mediaContentType === "IMAGE" && m.image?.url ? [{ kind: "image", src: m.image.url }]
    : m.mediaContentType === "VIDEO" && m.sources?.length ? [{ kind: "video", video: toVideo(m) }]
    : [],
  );
  const videoCover = p.coverMedia?.nodes.find((m) => m.mediaContentType === "VIDEO")?.previewImage?.url;
  const price = Number(p.priceRange.minVariantPrice.amount);
  // Presentment currency from the Storefront response (USD under @inContext US),
  // falling back to USD to match the configured market rather than the CAD base.
  const currency = (p.priceRange.minVariantPrice.currencyCode as "CAD" | "USD") || "USD";

  return {
    slug: p.handle,
    category,
    name: p.title,
    description: p.description || undefined,
    price: Number.isFinite(price) ? price : null,
    currency,
    priceNote: variants.length > 1 ? "From — varies by option" : "",
    availableForSale: p.availableForSale,
    length: mf(p.lengthMf) || lengthLabel(p),
    meta: [mf(p.colourMf), mf(p.textureMf)].filter(Boolean).join(" · ") || undefined,
    // Photos first; a video-only listing uses its video's thumbnail as the cover.
    images: images.length ? images : p.featuredImage ? [p.featuredImage.url] : videoCover ? [videoCover] : [],
    coverIsVideo: !images.length && !p.featuredImage && Boolean(videoCover),
    videos: videos.length ? videos : undefined,
    gallery: gallery.length ? gallery : undefined,
    tags: p.tags,
    productType: p.productType || undefined,
    options,
    variants,
    // medical editorial extras (from bimz metafields)
    colour: mf(p.colourMf),
    texture: mf(p.textureMf),
    cons: mf(p.consMf),
    match: mf(p.matchMf),
    why: mf(p.whyMf),
    conf: mf(p.confMf),
  };
}
