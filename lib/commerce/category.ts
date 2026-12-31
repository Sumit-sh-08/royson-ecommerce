// Assigns every Shopify product to exactly one storefront category
// (an APPROVED_COLLECTIONS handle), so a product added in Shopify lands
// in its own category page — shirts under shirts, trousers under pants,
// and so on — with no manual storefront bookkeeping.
//
// Explicit signals win, in this order: the `custom.category` metafield,
// Shopify's standard product category, the product's collections, its
// product type, then its tags. The product title/handle keywords are the
// last resort for a plainly-created product ("Navy Linen Shirt").
// Anything still unmatched stays visible under New Arrivals until the
// owner files it in Shopify, at which point it moves automatically.
//
// Pure module (no I/O) so the mapping is unit-testable.
import type { ApprovedCollection } from "@/lib/site";

export type ProductCategoryInput = {
  /** `custom.category` metafield value, if set. */
  metafieldCategory?: string | null;
  /** Shopify standard category name and/or taxonomy handle, if set. */
  shopifyCategory?: string | null;
  collections?: { handle?: string; title?: string }[];
  productType?: string | null;
  tags?: string[];
  title: string;
  handle?: string;
};

type Hit = ApprovedCollection | "generic-shirt" | null;

/** Normalise to padded lowercase words: "Formal-Shirts" → " formal shirts ". */
const words = (s: string) =>
  ` ${s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()} `;

/**
 * Match one piece of text (a collection handle, a product type, a tag…)
 * against the category aliases. Most specific garment first, so
 * "chino pants" is chinos (not pants) and "sport coat" is a blazer.
 * A bare "shirt/shirts" is only a generic hit: formal-vs-casual is
 * decided by the caller from the product's other words.
 */
function matchText(raw: string): Hit {
  const t = words(raw || "");
  if (!t.trim()) return null;
  // No standalone waistcoat category on the storefront — filed under Suits.
  if (/\b(waistcoats?|vests?)\b/.test(t)) return "suits";
  if (/\bsport\s+coats?\b/.test(t)) return "blazers";
  if (/\bshackets?\b/.test(t)) return "coats-outerwear";
  if (/\bblazers?\b/.test(t)) return "blazers";
  if (/\bchinos?\b/.test(t)) return "chinos";
  if (/\b(tuxedos?|pant\s+suits?|two\s+piece\s+suits?|three\s+piece\s+suits?)\b/.test(t)) return "suits";
  if (/\bsuits?\b/.test(t)) return "suits";
  if (/\b(trousers?|pants?|slacks?)\b/.test(t)) return "pants";
  if (/\b(formal|dress|business)\s+shirts?\b/.test(t)) return "formal-shirts";
  if (/\bcasual\s+shirts?\b/.test(t)) return "casual-shirts";
  if (/\b(t\s+shirts?|tshirts?|tees?)\b/.test(t)) return "casual-shirts";
  if (/\b(overcoats?|trench\s+coats?|coats?|outerwear|jackets?)\b/.test(t)) return "coats-outerwear";
  if (/\bshirts?\b/.test(t)) return "generic-shirt";
  return null;
}

export function categoryForProduct(input: ProductCategoryInput): ApprovedCollection | "new-arrivals" {
  const collections = input.collections ?? [];
  // Explicit Shopify signals, strongest first.
  const strongSources: string[] = [
    input.metafieldCategory || "",
    input.shopifyCategory || "",
    ...collections.flatMap((c) => [c.handle || "", c.title || ""]),
    input.productType || "",
    ...(input.tags ?? []),
  ];

  let genericShirt = false;
  for (const src of strongSources) {
    const hit = matchText(src);
    if (hit === "generic-shirt") {
      genericShirt = true;
    } else if (hit) {
      return hit;
    }
  }

  // Last resort: the product's own title (and handle words).
  const titleHit = matchText(`${input.title} ${(input.handle || "").replace(/-/g, " ")}`);
  if (titleHit && titleHit !== "generic-shirt") return titleHit;
  if (titleHit === "generic-shirt") genericShirt = true;

  if (genericShirt) {
    // A bare "Shirt" product type/collection/title with no formal/casual
    // qualifier defaults to Formal Shirts (existing behaviour); a
    // "casual" anywhere in the product's words files it under Casual.
    const all = words([...strongSources, input.title].join(" "));
    return /\bcasual\b/.test(all) ? "casual-shirts" : "formal-shirts";
  }

  return "new-arrivals";
}
