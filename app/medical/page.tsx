import ShopHero, { ShopConsultBand } from "@/components/shop/ShopHero";
import ShopView from "@/components/shop/ShopView";
import {
  HowWeHelp,
  ExpectBand,
  MedicalBuilderBand,
  NoteFromBimz,
  Aftercare,
  MedicalFAQ,
} from "@/components/v5/MedicalStory";
import { Footer } from "@/components/v5/HomeClose";
import { getProductsByCategory } from "@/lib/catalog";
import { deriveAttrs } from "@/lib/shopSearch";

export const dynamic = "force-dynamic"; // live Shopify data on every load (see lib/shopify/client.ts)

/* Medical shop — canvas "Shop" design (v5): masthead + title band, search &
   filter bar, product grid, then the medical guidance sections, closing with
   the consult band. AppChrome skips its shared header/footer here. */
export default async function Page() {
  // Medical wigs only — toppers and accessories have their own pages (/toppers, /accessories).
  const products = (await getProductsByCategory("medical")).filter((p) => deriveAttrs(p).kind === "Wigs");
  return (
    <section className="view v5page">
      <ShopHero
        image="/images/banners/medical.webp"
        crumb="Medical"
        eyebrow="The Shop · Medical & hair-loss support"
        title="The medical collection."
        lede="Comfort-first human-hair wigs for alopecia, chemotherapy and thinning — each one fitted privately in the Frisco or Oakville studio, or on a video call."
      />
      <ShopView products={products} category="medical" anchor="med-shop" />
      <HowWeHelp />
      <ExpectBand />
      <MedicalBuilderBand />
      <NoteFromBimz />
      <Aftercare />
      <MedicalFAQ />
      <ShopConsultBand medical />
      <Footer />
    </section>
  );
}
