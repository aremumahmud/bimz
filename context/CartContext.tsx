"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";

export type CartItem = {
  slug: string;
  merchandiseId?: string; // Shopify variant GID (identity for checkout)
  variantTitle?: string; // e.g. "Hand sewn / Medium 22.5\""
  name: string;
  price: number | null;
  currency: string;
  image?: string;
  meta?: string;
  category: string;
  qty: number;
};

/** A cart line's identity: the Shopify variant when we have it, else the product handle. */
export function lineKey(i: Pick<CartItem, "slug" | "merchandiseId">): string {
  return i.merchandiseId || i.slug;
}

type CartCtx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  ready: boolean;
};

const Ctx = createContext<CartCtx | null>(null);
// v2 — lines are keyed by merchandiseId now; start clean to avoid clashing with old slug-keyed data.
const KEY = "bimz-cart-v2";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      // Back from Shopify checkout ("Back to Bimz" adds ?checkout=done): the
      // bag was bought, so start empty and tidy the address bar.
      const url = new URL(window.location.href);
      if (url.searchParams.get("checkout") === "done") {
        localStorage.removeItem(KEY);
        url.searchParams.delete("checkout");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      } else {
        const raw = localStorage.getItem(KEY);
        if (raw) setItems(JSON.parse(raw));
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items, ready]);

  const add = useCallback((item: Omit<CartItem, "qty">, qty = 1) => {
    const key = lineKey(item);
    setItems((prev) => {
      const found = prev.find((i) => lineKey(i) === key);
      if (found) {
        return prev.map((i) => (lineKey(i) === key ? { ...i, qty: i.qty + qty } : i));
      }
      return [...prev, { ...item, qty }];
    });
  }, []);

  const remove = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => lineKey(i) !== key));
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((prev) =>
      prev.flatMap((i) => (lineKey(i) === key ? (qty <= 0 ? [] : [{ ...i, qty }]) : [i]))
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const count = useMemo(() => items.reduce((n, i) => n + i.qty, 0), [items]);
  const subtotal = useMemo(
    () => items.reduce((n, i) => n + (i.price ?? 0) * i.qty, 0),
    [items]
  );

  const value = useMemo(
    () => ({ items, count, subtotal, add, remove, setQty, clear, ready }),
    [items, count, subtotal, add, remove, setQty, clear, ready]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
