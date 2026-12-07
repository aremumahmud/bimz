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

export const revalidate = 300;

/* Medical shop — canvas "Shop" design (v5): masthead + title band, search &
   filter bar, product grid, then the medical guidance sections, closing with
   the consult band. AppChrome skips its shared header/footer here. */
export default async function Page() {
  const products = await getProductsByCategory("medical");
  return (
    <section className="view v5page">
      <ShopHero
        crumb="Medical"
        eyebrow="The Shop · Medical & hair-loss support"
        title="The medical collection."
        lede="Comfort-first human-hair pieces for alopecia, chemotherapy and thinning — each one fitted privately in the Frisco studio or on a video call."
        count={products.length}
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
