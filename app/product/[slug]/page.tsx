import { notFound } from "next/navigation";
import { getProduct } from "@/lib/catalog";
import ProductView from "./ProductView";

export const revalidate = 300;

// Render product pages on-demand (ISR) rather than pre-rendering all ~120 at
// build time — each is cached for `revalidate` seconds after first visit.
export const dynamicParams = true;
export async function generateStaticParams() {
  return [];
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <ProductView product={product} />;
}
