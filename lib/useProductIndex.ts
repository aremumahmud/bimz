"use client";

import { useEffect, useState } from "react";

export type IndexProduct = {
  slug: string;
  category: string;
  name: string;
  price: number | null;
  currency: string;
  length?: string;
  meta?: string;
  image?: string | null;
};

// Simple module-level cache so the index is fetched once per session.
let cache: IndexProduct[] | null = null;

export function useProductIndex(): IndexProduct[] {
  const [items, setItems] = useState<IndexProduct[]>(cache ?? []);
  useEffect(() => {
    if (cache) {
      setItems(cache);
      return;
    }
    let alive = true;
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => {
        if (alive && Array.isArray(d.products)) {
          cache = d.products;
          setItems(d.products);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return items;
}

export function useProduct(slug?: string): IndexProduct | undefined {
  const items = useProductIndex();
  if (!slug) return undefined;
  return items.find((p) => p.slug === slug);
}
