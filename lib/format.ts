// Pure formatting helpers — safe to import from client or server components.

export function formatPrice(price: number | null, currency = "CAD") {
  if (price == null) return "By consultation";
  return `$${price.toLocaleString("en-US")} ${currency}`;
}
