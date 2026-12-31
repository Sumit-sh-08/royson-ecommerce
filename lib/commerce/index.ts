// Single commerce data layer. UI only calls these functions.
// Products come exclusively from Shopify: every ACTIVE product published
// to the Headless sales channel shows up — no tags/metafields required
// (category is inferred, see categoryOf below). Until the SHOPIFY_* env
// vars are configured there is no catalogue and no demo data — getProducts()
// still returns [] for page rendering (logged loudly), while
// getProductsStrict() throws so /api/products can report 503/502 instead
// of masquerading a failure as an empty-but-successful catalogue.
import type { Product, Collection } from "@/types/commerce";
import { CATEGORIES } from "@/lib/site";
import { categoryForProduct } from "@/lib/commerce/category";
import {
  shopify,
  shopifyConfigured,
  ShopifyNotConfiguredError,
  getShopifyConfig,
} from "@/lib/shopify/client";

export const isLive = shopifyConfigured;
export { ShopifyNotConfiguredError } from "@/lib/shopify/client";
export { ShopifyRequestError } from "@/lib/shopify/client";

const PRODUCT_FIELDS = `id handle title description descriptionHtml tags productType createdAt updatedAt
  featuredImage { url altText }
  images(first: 50) { edges { node { url altText } } }
  collections(first: 20) { edges { node { handle title } } }
  variants(first: 100) { pageInfo { hasNextPage endCursor } edges { node { id title sku availableForSale
    selectedOptions { name value } price { amount currencyCode } compareAtPrice { amount } image { url altText } } } }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount } }
  category { id name }
  metafields(identifiers: [{namespace:"custom",key:"fit"},{namespace:"custom",key:"fabric"},{namespace:"custom",key:"occasion"},{namespace:"custom",key:"category"},{namespace:"custom",key:"size_chart"}]) { key value }`;
const money = (m?: { amount: string } | null) => (m ? parseFloat(m.amount) : undefined);
function meta(mf: ({ key: string; value: string } | null)[] | null | undefined, k: string) {
  // Shopify returns null entries for identifier metafields that aren't set.
  return mf?.find((m) => m?.key === k)?.value;
}
function stripHtml(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
type GEdge<T> = { edges: { node: T }[] };
type GVariants = GEdge<{
  id: string; title: string; sku?: string; availableForSale: boolean;
  selectedOptions: { name: string; value: string }[];
  price: { amount: string }; compareAtPrice?: { amount: string } | null;
  image?: { url: string; altText?: string } | null;
}> & { pageInfo?: { hasNextPage: boolean; endCursor: string | null } };
interface GProduct {
  id: string; handle: string; title: string; description?: string | null; descriptionHtml?: string | null;
  tags?: string[] | null; productType?: string | null; createdAt: string; updatedAt?: string;
  category?: { id?: string; name?: string } | null;
  images?: GEdge<{ url: string; altText?: string | null }> | null;
  featuredImage?: { url: string; altText?: string | null } | null;
  collections?: GEdge<{ handle: string; title: string }> | null;
  variants?: GVariants | null;
  metafields?: { key: string; value: string }[] | null;
}
function categoryOf(g: GProduct): string {
  const cols = (g.collections?.edges || []).map((e) => e.node);
  // Single source of truth for the mapping — see ./category. Unmatched,
  // published products stay visible under New Arrivals until the owner
  // files them in Shopify, then they move to that category automatically.
  return categoryForProduct({
    metafieldCategory: meta(g.metafields, "category"),
    shopifyCategory: g.category ? `${g.category.name || ""}` : null,
    collections: cols,
    productType: g.productType,
    tags: g.tags ?? [],
    title: g.title,
    handle: g.handle,
  });
}
function normalize(g: GProduct, category: string): Product {
  const variants = (g.variants?.edges || []).map((e) => {
    const opt = Object.fromEntries((e.node.selectedOptions || []).map((o) => [o.name.toLowerCase(), o.value]));
    return {
      id: e.node.id, title: e.node.title, sku: e.node.sku,
      size: opt.size || "One Size", color: opt.color || opt.colour || "As shown",
      price: money(e.node.price) ?? 0, compareAtPrice: money(e.node.compareAtPrice),
      available: Boolean(e.node.availableForSale),
      image: e.node.image ? { url: e.node.image.url, alt: e.node.image.altText || g.title } : undefined,
    };
  });
  const seen = new Set<string>();
  const images = (g.images?.edges || [])
    .map((e) => ({ url: e.node.url, alt: e.node.altText || g.title }))
    .filter((im) => (seen.has(im.url) ? false : (seen.add(im.url), true)));
  if (!images.length && g.featuredImage) images.push({ url: g.featuredImage.url, alt: g.featuredImage.altText || g.title });
  const description = g.description?.trim() ? g.description : stripHtml(g.descriptionHtml);
  return {
    id: g.id, handle: g.handle, title: g.title, description, category,
    productType: g.productType || undefined,
    tags: g.tags ?? [], fit: meta(g.metafields, "fit"), fabric: meta(g.metafields, "fabric"), occasion: meta(g.metafields, "occasion"),
    sizeChart: meta(g.metafields, "size_chart"),
    images, variants, price: variants[0]?.price ?? 0, compareAtPrice: variants[0]?.compareAtPrice,
    available: variants.some((v) => v.available), createdAt: g.createdAt, updatedAt: g.updatedAt,
  };
}

/** Paginate a product's variants past the first 100 so no variant is dropped. */
async function fetchRemainingVariants(productId: string, cursor: string | null): Promise<GVariants["edges"]> {
  const out: GVariants["edges"] = [];
  let after = cursor;
  for (let page = 0; page < 20 && after; page++) {
    const data = await shopify<{ product: { variants: GVariants } }>(
      `query($id:ID!,$cursor:String){ product(id:$id){ variants(first:100, after:$cursor){ pageInfo{ hasNextPage endCursor } edges{ node{ id title sku availableForSale selectedOptions{ name value } price{ amount currencyCode } compareAtPrice{ amount } image{ url altText } } } } } }`,
      { id: productId, cursor: after },
    );
    out.push(...data.product.variants.edges);
    if (!data.product.variants.pageInfo?.hasNextPage) break;
    after = data.product.variants.pageInfo.endCursor;
  }
  return out;
}

async function fetchAllProducts(): Promise<GProduct[]> {
  // Paginate the whole catalogue (newest first) so nothing is capped.
  const nodes: GProduct[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 200; page++) {
    const data: { products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } } =
      await shopify<{ products: GEdge<GProduct> & { pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(
        `query($cursor:String){ products(first: 100, after: $cursor, sortKey: CREATED_AT, reverse: true) { pageInfo { hasNextPage endCursor } edges { node { ${PRODUCT_FIELDS} } } } }`,
        { cursor },
      );
    nodes.push(...data.products.edges.map((e) => e.node));
    if (!data.products.pageInfo.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor;
    if (!cursor) break;
  }
  // Products with >100 variants: fetch the remainder explicitly.
  for (const g of nodes) {
    const info = g.variants?.pageInfo;
    if (info?.hasNextPage && g.variants) {
      const rest = await fetchRemainingVariants(g.id, info.endCursor);
      g.variants = { ...g.variants, edges: [...g.variants.edges, ...rest] };
    }
  }
  return nodes;
}

/**
 * Strict fetch for API routes: throws ShopifyNotConfiguredError /
 * ShopifyRequestError instead of hiding failures behind an empty array.
 * A genuinely empty (but reachable) catalogue still returns [].
 */
export async function getProductsStrict(): Promise<Product[]> {
  const cfg = getShopifyConfig();
  if (!cfg.configured) {
    throw new ShopifyNotConfiguredError(
      cfg.missing,
      cfg.domain && !cfg.domainIsMyshopify
        ? `"${cfg.domain}" is not a myshopify.com domain — set SHOPIFY_STORE_DOMAIN to your verified myshopify.com domain.`
        : "Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN (see SHOPIFY_SETUP.md).",
    );
  }
  if (!cfg.domainIsMyshopify) {
    throw new ShopifyNotConfiguredError(
      ["SHOPIFY_STORE_DOMAIN"],
      `"${cfg.domain}" is not a myshopify.com domain — use your verified myshopify.com domain instead of a custom domain.`,
    );
  }
  return (await fetchAllProducts()).map((g) => normalize(g, categoryOf(g)));
}

export async function getProducts(): Promise<Product[]> {
  try {
    return await getProductsStrict();
  } catch (err) {
    // Page rendering must not crash the whole site if Shopify is down, but
    // this is never silent and never cached as a successful empty catalogue
    // by /api/products (which uses the strict variant above).
    console.error("[commerce] Shopify fetch failed; rendering empty catalogue for pages.", err);
    return [];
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
export async function searchProductsStrict(q: string): Promise<Product[]> {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const all = await getProductsStrict();
  return all.filter((p) => [p.title, p.category, p.fabric || "", p.fit || "", p.occasion || "", ...p.tags].join(" ").toLowerCase().includes(needle));
}
