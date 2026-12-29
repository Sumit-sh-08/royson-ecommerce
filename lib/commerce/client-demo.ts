// Client-safe product access for pages that only need the catalogue by id
// (wishlist). Fetches the same Shopify catalogue the server renders via
// /api/products, so newly added Shopify products are matchable here too;
// returns an empty catalogue when offline or Shopify is not configured.
import type { Product } from "@/types/commerce";
export async function getProducts(): Promise<Product[]> {
  try {
    const r = await fetch("/api/products");
    if (r.ok) {
      const products = (await r.json()) as Product[];
      if (Array.isArray(products)) return products;
    }
  } catch { /* offline */ }
  return [];
}
