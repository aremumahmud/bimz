import FashionIntro from "@/components/fashion/FashionIntro";
import ShopByLength from "@/components/fashion/ShopByLength";
import { BuilderBand, FeatureBands } from "@/components/fashion/FashionBands";
import { getProductsByCategory } from "@/lib/catalog";

export const revalidate = 300;

export default async function Page() {
  const products = await getProductsByCategory("fashion");
  return (
    <section className="view">
      <FashionIntro />
      <ShopByLength products={products} />
      <BuilderBand />
      <FeatureBands />
    </section>
  );
}
