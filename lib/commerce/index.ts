// Single commerce data layer. UI only calls these functions.
// Products come exclusively from Shopify: every ACTIVE product published
// to the Headless sales channel shows up — no tags/metafields required
// (category is inferred, see categoryOf below). Until the SHOPIFY_* env
// vars are configured the catalogue is intentionally empty — there is no
// sample/demo product data.
import type { Product, Collection } from "@/types/commerce";
import { APPROVED_COLLECTIONS, CATEGORIES } from "@/lib/site";
import { shopify, shopifyConfigured } from "@/lib/shopify/client";

export const isLive = shopifyConfigured;

const PRODUCT_FIELDS = `id handle title description tags productType createdAt updatedAt
  featuredImage { url altText }
  images(first: 8) { edges { node { url altText } } }
  collections(first: 10) { edges { node { handle title } } }
  variants(first: 40) { edges { node { id title sku availableForSale
    selectedOptions { name value } price { amount currencyCode } compareAtPrice { amount } image { url altText } } } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount } }
  metafields(identifiers: [{namespace:"custom",key:"fit"},{namespace:"custom",key:"fabric"},{namespace:"custom",key:"occasion"},{namespace:"custom",key:"category"},{namespace:"custom",key:"size_chart"}]) { key value }`;
const money = (m?: { amount: string } | null) => (m ? parseFloat(m.amount) : undefined);
function meta(mf: { key: string; value: string }[], k: string) { return mf?.find((m) => m.key === k)?.value; }

const slugify = (s: string) => s.toLowerCase().trim().replaceAll("&", "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function matchApproved(candidates: string[]): string | null {
  for (const raw of candidates) {
    const c = slugify(raw || "");
    if (!c) continue;
    for (const a of APPROVED_COLLECTIONS) {
      if (c === a || c === `${a}s` || `${c}s` === a || c.endsWith(`-${a}`) || c.includes(a)) return a;
    }
  }
  return null;
}
// Last-resort inference from the product's own words, so a plainly-created
// product ("Navy Linen Shirt") still lands in the right collection.
function keywordCategory(text: string): string | null {
  const t = ` ${text.toLowerCase()} `;
  if (/\bblazers?\b/.test(t)) return "blazers";
  if (/\bchinos?\b/.test(t)) return "chinos";
  if (/\bsuits?\b/.test(t)) return "suits";
  if (/\b(trousers?|pants?)\b/.test(t)) return "pants";
  if (/\b(overcoats?|coats?|trench)\b/.test(t)) return "coats-outerwear";
  if (/\bshirts?\b/.test(t)) return /\bcasual\b/.test(t) ? "casual-shirts" : "formal-shirts";
  return null;
}
type GEdge<T> = { edges: { node: T }[] };
interface GProduct {
  id: string; handle: string; title: string; description: string; tags: string[]; productType?: string; createdAt: string;
  images: GEdge<{ url: string; altText?: string }>; featuredImage?: { url: string; altText?: string };
  collections?: GEdge<{ handle: string; title: string }>;
  variants: GEdge<{ id: string; title: string; sku?: string; availableForSale: boolean; selectedOptions: { name: string; value: string }[]; price: { amount: string }; compareAtPrice?: { amount: string } | null; image?: { url: string; altText?: string } }>;
  metafields: { key: string; value: string }[];
}
function categoryOf(g: GProduct): string {
  const cols = (g.collections?.edges || []).map((e) => e.node);
  const byHandle = matchApproved([meta(g.metafields, "category") || "", ...cols.map((c) => c.handle), ...cols.map((c) => c.title), g.productType || "", ...(g.tags || [])]);
  if (byHandle) return byHandle;
  const byKeyword = keywordCategory(`${g.title} ${g.productType || ""} ${(g.tags || []).join(" ")} ${cols.map((c) => c.title).join(" ")}`);
  if (byKeyword) return byKeyword;
  // Uncategorised but published: still visible (home, New Arrivals, search,
  // sitemap, its own product page) until the owner files it under a
  // collection/tag in Shopify — then it moves to that collection automatically.
  return "new-arrivals";
}
function normalize(g: GProduct, category: string): Product {
  const variants = g.variants.edges.map((e) => {
    const opt = Object.fromEntries(e.node.selectedOptions.map((o) => [o.name.toLowerCase(), o.value]));
    return {
      id: e.node.id, title: e.node.title, sku: e.node.sku,
      size: opt.size || "One Size", color: opt.color || opt.colour || "As shown",
      price: money(e.node.price) ?? 0, compareAtPrice: money(e.node.compareAtPrice),
      available: e.node.availableForSale,
      image: e.node.image ? { url: e.node.image.url, alt: e.node.image.altText || g.title } : undefined,
    };
  });
  const seen = new Set<string>();
  const images = g.images.edges
    .map((e) => ({ url: e.node.url, alt: e.node.altText || g.title }))
    .filter((im) => (seen.has(im.url) ? false : (seen.add(im.url), true)));
  if (!images.length && g.featuredImage) images.push({ url: g.featuredImage.url, alt: g.featuredImage.altText || g.title });
  return {
    id: g.id, handle: g.handle, title: g.title, description: g.description, category,
    tags: g.tags, fit: meta(g.metafields, "fit"), fabric: meta(g.metafields, "fabric"), occasion: meta(g.metafields, "occasion"),
    sizeChart: meta(g.metafields, "size_chart"),
    images, variants, price: variants[0]?.price ?? 0, compareAtPrice: variants[0]?.compareAtPrice,
    available: variants.some((v) => v.available), createdAt: g.createdAt,
  };
}

export async function getProducts(): Promise<Product[]> {
  if (!isLive) return [];
  try {
    // Paginate the whole catalogue (newest first) so nothing is capped at 100.
    const nodes: GProduct[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 20; page++) {
      const data: { products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } } = await shopify<{ products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(
        `query($cursor:String){ products(first: 100, after: $cursor, sortKey: CREATED_AT, reverse: true) { pageInfo { hasNextPage endCursor } edges { node { ${PRODUCT_FIELDS} } } } }`,
        { cursor },
      );
      nodes.push(...data.products.edges.map((e) => e.node));
      if (!data.products.pageInfo.hasNextPage) break;
      cursor = data.products.pageInfo.endCursor;
    }
    // Live catalogue is authoritative — even if temporarily empty, never
    // silently swap real Shopify data back to demo products.
    return nodes.map((g) => normalize(g, categoryOf(g)));
  } catch (err) { console.error("[commerce] Shopify fetch failed, returning empty catalogue.", err); return []; }
}
export async function getProduct(handle: string) { return (await getProducts()).find((p) => p.handle === handle); }
export async function getCollectionProducts(handle: string) {
  const all = await getProducts();
  if (handle === "new-arrivals") return [...all].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 12);
  if (handle === "collections") return all;
  return all.filter((p) => p.category === handle);
}
export function getCollections(): Collection[] {
  return CATEGORIES.map((c) => ({ handle: c.slug, title: c.label, description: c.blurb, image: c.image }));
}
export async function searchProducts(q: string): Promise<Product[]> {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const all = await getProducts();
  return all.filter((p) => [p.title, p.category, p.fabric || "", p.fit || "", p.occasion || "", ...p.tags].join(" ").toLowerCase().includes(needle));
}
