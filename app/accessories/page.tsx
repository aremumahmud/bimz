import ShopHero, { ShopConsultBand } from "@/components/shop/ShopHero";
import ShopView from "@/components/shop/ShopView";
import { Footer } from "@/components/v5/HomeClose";
import { getProductsByCategory } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

export const dynamic = "force-dynamic"; // live Shopify data on every load (see lib/shopify/client.ts)
export const metadata = { title: "Wig Accessories — Bimz Hair" };

/* Accessories landing page — same v5 shop design as Medical and Fashion.
   Accessories belong to the Medical category (they still appear in /medical
   too); this page shows only accessories. */
export default async function Page() {
  const medical = await getProductsByCategory("medical").catch(() => []);
  const products = medical.filter((p) => deriveAttrs(p).kind === "Accessories");
  return (
    <section className="view v5page">
      <ShopHero
        image="/images/banners/accessories.webp"
        crumb="Accessories"
        parent={{ label: "Medical", href: "/medical" }}
        eyebrow="The Shop · Wig accessories"
        title="The accessories."
        lede="Wig caps, grips and the finishing touches that keep your piece comfortable, secure and looking its best."
      />
      <ShopView products={products} category="accessories" anchor="accessories-shop" />
      <ShopConsultBand medical />
      <Footer />
    </section>
  );
}
