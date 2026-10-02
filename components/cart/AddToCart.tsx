"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ShoppingBag02Icon, Tick02Icon, Calendar03Icon } from "@hugeicons/core-free-icons";
import { useCart, type CartItem } from "@/context/CartContext";

type Props = {
  item: Omit<CartItem, "qty">;
  qty?: number;
  variant?: "full" | "compact";
  className?: string;
};

export default function AddToCart({ item, qty = 1, variant = "full", className }: Props) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);

  // Medical / unpriced pieces are booked, not bought — carry the piece to booking.
  if (item.price == null) {
    return (
      <Link
        className={`atc atc-book ${variant} ${className ?? ""}`}
        href={`/booking?product=${encodeURIComponent(item.slug)}`}
      >
        <HugeiconsIcon icon={Calendar03Icon} size={variant === "compact" ? 15 : 17} strokeWidth={1.7} />
        {variant === "compact" ? "Enquire" : "Book a consultation"}
      </Link>
    );
  }

  const onAdd = () => {
    add(item, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <button
      type="button"
      className={`atc ${variant} ${added ? "added" : ""} ${className ?? ""}`}
      onClick={onAdd}
    >
      <HugeiconsIcon
        icon={added ? Tick02Icon : ShoppingBag02Icon}
        size={variant === "compact" ? 15 : 17}
        strokeWidth={1.7}
      />
      {added ? "Added" : variant === "compact" ? "Add" : "Add to cart"}
    </button>
  );
}
