import ShopHero from "@/components/shop/ShopHero";
import { Origin, Consult, Footer } from "@/components/v5/HomeClose";
import Film from "@/components/v5/Film";

export const metadata = { title: "The Bimz Story — Bimz Hair" };

/* The Bimz Experience — the full story ("Read Our Story" from the home page). */
export default function Page() {
  return (
    <section className="view v5page">
      <ShopHero
        crumb="Our story"
        eyebrow="The Bimz Experience"
        title="The Bimz Story."
        lede="From Oakville, Ontario to Frisco, Texas: how one woman's patience became a studio built around listening first."
      />
      <Origin />
      <Film />
      <Consult />
      <Footer />
    </section>
  );
}
