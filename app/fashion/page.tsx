import ShopHero from "@/components/shop/ShopHero";
import ShopView from "@/components/shop/ShopView";
import { BuilderBand, StyleConsult } from "@/components/v5/FashionStory";
import { Footer } from "@/components/v5/HomeClose";
import { getProductsByCategory } from "@/lib/catalog";

export const revalidate = 300;

/* Fashion shop — canvas "Shop" design (v5): masthead + title band, search &
   filter bar, product grid, custom builder band, style consultation card.
   AppChrome skips its shared header/footer here; the v5 footer closes the page. */
export default async function Page() {
  const products = await getProductsByCategory("fashion");
  return (
    <section className="view v5page">
      <ShopHero
        crumb="Fashion"
        eyebrow="The Shop · Fashion & everyday hair"
        title="The fashion collection."
        lede="100% human-hair wigs, toppers and finishing touches — ready to wear, or fitted and finished to you in a private consultation."
        count={products.length}
      />
      <ShopView products={products} category="fashion" anchor="fash-shop" />
      <BuilderBand />
      <StyleConsult />
      <Footer />
    </section>
  );
}
