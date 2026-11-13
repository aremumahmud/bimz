import type { CatalogProduct } from "@/lib/catalog";
import ProductCard from "./ProductCard";

// Order the length groups the way the store is browsed.
const GROUP_ORDER: { key: string; title: string; note: string }[] = [
  { key: "Short", title: "Short", note: "Chin to shoulder — light, easy, everyday." },
  { key: "Mid", title: "Mid-length", note: "Shoulder to collarbone — the most-loved lengths." },
  { key: "Long", title: "Long", note: "Past the chest — soft movement and drama." },
  { key: "Extra long", title: "Extra long", note: "Waist-skimming statement lengths." },
  { key: "Toppers", title: "Toppers", note: "Crown coverage and added volume." },
  { key: "Accessories", title: "Accessories", note: "Caps, care and the finishing touches." },
];

export default function ShopByLength({ products }: { products: CatalogProduct[] }) {
  const groups = GROUP_ORDER.map((g) => ({
    ...g,
    items: products.filter((p) => p.length === g.key),
  })).filter((g) => g.items.length > 0);

  // Anything without a recognised length bucket goes into a catch-all.
  const bucketed = new Set(groups.flatMap((g) => g.items.map((p) => p.slug)));
  const rest = products.filter((p) => !bucketed.has(p.slug));

  return (
    <div className="wrap fx-shop" id="fash-shop">
      {groups.map((g) => (
        <section className="fx-group" key={g.title}>
          <div className="fx-group-head">
            <h2>{g.title}</h2>
            <span>{g.note}</span>
          </div>
          <div className="fx-grid">
            {g.items.map((p) => (
              <ProductCard p={p} key={p.slug} />
            ))}
          </div>
        </section>
      ))}
      {rest.length > 0 ? (
        <section className="fx-group">
          <div className="fx-group-head">
            <h2>More pieces</h2>
            <span>The rest of the collection.</span>
          </div>
          <div className="fx-grid">
            {rest.map((p) => (
              <ProductCard p={p} key={p.slug} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
