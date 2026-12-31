// Pure price helpers for collection filtering (unit-testable).
// No hardcoded ceiling: the range comes from actual product prices and
// a null cap means "show everything, including items above ₹30,000".
import type { Product } from "@/types/commerce";

export function priceRange(products: Pick<Product, "price">[]): { min: number; max: number } {
  if (!products.length) return { min: 0, max: 1000 };
  return {
    min: Math.min(...products.map((p) => p.price)),
    max: Math.max(...products.map((p) => p.price), 1000),
  };
}

/** Effective slider value: null cap = the dynamic catalogue maximum. */
export function effectiveMaxPrice(cap: number | null, max: number): number {
  return cap ?? max;
}

export function withinMaxPrice(product: Pick<Product, "price">, cap: number | null, max: number): boolean {
  return product.price <= effectiveMaxPrice(cap, max);
}
