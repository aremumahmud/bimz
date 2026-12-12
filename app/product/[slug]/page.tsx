import { notFound } from "next/navigation";
import { getProduct, getProductsByCategory, type CatalogProduct } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";
import ProductView from "./ProductView";

// Live Shopify data on every load, so price/photo edits show at once and Draft
// or unpublished products 404 straight away (see lib/shopify/client.ts).
export const dynamic = "force-dynamic";

/** Up to four pieces from the same category, ranked by shared attributes
 *  (type, length, texture, colour, lace) and closeness in length. */
function related(product: CatalogProduct, pool: CatalogProduct[]): CatalogProduct[] {
  const a = deriveAttrs(product);
  const overlap = (x: string[], y: string[]) => x.filter((v) => y.includes(v)).length;
  return pool
    .filter((p) => p.slug !== product.slug && p.images.length > 0 && p.availableForSale !== false)
    .map((p) => {
      const b = deriveAttrs(p);
      let score = (a.kind === b.kind ? 3 : 0) + overlap(a.length, b.length) * 2 + overlap(a.texture, b.texture) * 2 + overlap(a.colour, b.colour) + overlap(a.lace, b.lace);
      if (a.inches && b.inches) score += Math.max(0, 2 - Math.abs(a.inches - b.inches) / 4);
      return { p, score };
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 4)
    .map((x) => x.p);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const pool = await getProductsByCategory(product.category).catch(() => [] as CatalogProduct[]);
  return <ProductView product={product} related={related(product, pool)} />;
}
