import ShopHero, { ShopConsultBand } from "@/components/shop/ShopHero";
import ShopView from "@/components/shop/ShopView";
import { ChoosingATopper } from "@/components/v5/ToppersStory";
import { Footer } from "@/components/v5/HomeClose";
import { getProductsByCategory } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

export const dynamic = "force-dynamic"; // live Shopify data on every load (see lib/shopify/client.ts)
export const metadata = { title: "Hair Toppers — Bimz Hair" };

/* Toppers landing page — same v5 shop design as Medical and Fashion.
   Toppers belong to the Medical category (they still appear in /medical too);
   this page shows only toppers, with a "Base size" filter and guidance. */
export default async function Page() {
  const medical = await getProductsByCategory("medical").catch(() => []);
  const products = medical.filter((p) => deriveAttrs(p).kind === "Toppers");
  return (
    <section className="view v5page">
      <ShopHero
        image="/images/banners/toppers.webp"
        crumb="Toppers"
        parent={{ label: "Medical", href: "/medical" }}
        eyebrow="The Shop · Hair toppers"
        title="The topper collection."
        lede="100% human-hair toppers for lift, volume and crown coverage — in Small, Medium and Large bases, fitted and colour-matched to you in a private consultation."
      />
      <ShopView products={products} category="toppers" anchor="toppers-shop" />
      <ChoosingATopper />
      <ShopConsultBand medical />
      <Footer />
    </section>
  );
}
