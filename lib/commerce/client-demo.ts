// Client-safe product access for pages that only need the catalogue by id
// (wishlist). Fetches the same live-or-demo catalogue the server renders via
// /api/products, so newly added Shopify products are matchable here too;
// falls back to demo data when offline.
import { demoProducts } from "@/data/demo";
import type { Product } from "@/types/commerce";
export async function getProducts(): Promise<Product[]> {
  try {
    const r = await fetch("/api/products");
    if (r.ok) {
      const products = (await r.json()) as Product[];
      if (Array.isArray(products) && products.length) return products;
    }
  } catch { /* offline */ }
  return demoProducts;
}
