// Single commerce data layer. UI only calls these functions.
// Products come exclusively from Shopify: every ACTIVE product published
// to the Headless sales channel shows up — no tags/metafields required
// (category is inferred, see categoryOf below). Until the SHOPIFY_* env
// vars are configured the catalogue is intentionally empty — there is no
// sample/demo product data.
import type { Product, Collection } from "@/types/commerce";
import { CATEGORIES } from "@/lib/site";
import { categoryForProduct } from "@/lib/commerce/category";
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
type GEdge<T> = { edges: { node: T }[] };
interface GProduct {
  id: string; handle: string; title: string; description: string; tags: string[]; productType?: string; createdAt: string;
  category?: { name?: string; taxonomyHandle?: string } | null;
  images: GEdge<{ url: string; altText?: string }>; featuredImage?: { url: string; altText?: string };
  collections?: GEdge<{ handle: string; title: string }>;
  variants: GEdge<{ id: string; title: string; sku?: string; availableForSale: boolean; selectedOptions: { name: string; value: string }[]; price: { amount: string }; compareAtPrice?: { amount: string } | null; image?: { url: string; altText?: string } }>;
  metafields: { key: string; value: string }[];
}
function categoryOf(g: GProduct): string {
  const cols = (g.collections?.edges || []).map((e) => e.node);
  // Single source of truth for the mapping — see ./category. Unmatched,
  // published products stay visible under New Arrivals until the owner
  // files them in Shopify, then they move to that category automatically.
  return categoryForProduct({
    metafieldCategory: meta(g.metafields, "category"),
    shopifyCategory: g.category ? `${g.category.name || ""} ${g.category.taxonomyHandle || ""}` : null,
    collections: cols,
    productType: g.productType,
    tags: g.tags,
    title: g.title,
    handle: g.handle,
  });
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

async function fetchAllProducts(withTaxonomyCategory: boolean): Promise<GProduct[]> {
  // Ask for Shopify's standard product category when available; stores on
  // older API versions (or without that field's access) fall back to the
  // same query without it — categorisation then uses the other signals.
  const fields = withTaxonomyCategory
    ? PRODUCT_FIELDS.replace("productType", "productType category { name taxonomyHandle }")
    : PRODUCT_FIELDS;
  // Paginate the whole catalogue (newest first) so nothing is capped at 100.
  const nodes: GProduct[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 20; page++) {
    const data: { products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } } = await shopify<{ products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(
      `query($cursor:String){ products(first: 100, after: $cursor, sortKey: CREATED_AT, reverse: true) { pageInfo { hasNextPage endCursor } edges { node { ${fields} } } } }`,
      { cursor },
    );
    nodes.push(...data.products.edges.map((e) => e.node));
    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
  }
  return nodes;
}

export async function getProducts(): Promise<Product[]> {
  if (!isLive) return [];
  try {
    // Live catalogue is authoritative — even if temporarily empty, never
    // silently swap real Shopify data back to demo products.
    return (await fetchAllProducts(true)).map((g) => normalize(g, categoryOf(g)));
  } catch (firstErr) {
    try {
      console.warn("[commerce] Query with product category failed; retrying without it.", firstErr);
      return (await fetchAllProducts(false)).map((g) => normalize(g, categoryOf(g)));
    } catch (err) {
      console.error("[commerce] Shopify fetch failed, returning empty catalogue.", err);
      return [];
    }
  }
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
