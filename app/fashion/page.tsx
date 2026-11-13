import FashionIntro from "@/components/fashion/FashionIntro";
import FashionShop from "@/components/fashion/FashionShop";
import { BuilderBand, FeatureBands } from "@/components/fashion/FashionBands";
import { getProductsByCategory } from "@/lib/catalog";

export const revalidate = 300;

export default async function Page() {
  const products = await getProductsByCategory("fashion");
  return (
    <section className="view">
      <FashionIntro />
      <FashionShop products={products} />
      <BuilderBand />
      <FeatureBands />
    </section>
  );
}
