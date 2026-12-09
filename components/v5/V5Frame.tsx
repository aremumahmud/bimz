import ShopHero from "@/components/shop/ShopHero";
import Masthead from "@/components/v5/Masthead";
import { Footer } from "@/components/v5/HomeClose";

/* Shared v5 frame for content pages, client forms and emailed-link pages.
   • With `title`: the standard banner (optionally a photo) carries the title.
   • Without: a slim burgundy masthead, so focused pages (forms) stay calm.
   The page body keeps its own markup inside `.v5-legacy`, where the older
   form/document styles are re-pointed to the v5 palette and Satoshi type.
   AppChrome skips its old header/footer for these routes (see V5_PREFIXES). */
export default function V5Frame({
  title,
  lede,
  image,
  imageRight,
  children,
}: {
  title?: string;
  lede?: string;
  image?: string;
  imageRight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="view v5page v5-legacy">
      {title ? (
        <ShopHero crumb={title} eyebrow="" title={title} lede={lede ?? ""} image={image} imageRight={imageRight} />
      ) : (
        <section className="v5hero v5hero-solid v5-shopbanner v5-slimbar">
          <Masthead />
        </section>
      )}
      <div className="v5-legacy-body">{children}</div>
      <Footer />
    </section>
  );
}
