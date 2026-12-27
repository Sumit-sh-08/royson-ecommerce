import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/commerce";
import { APPROVED_COLLECTIONS, site } from "@/lib/site";
import { OCCASIONS } from "@/data/demo";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();
  const now = new Date();
  const statics = ["", "/collections", "/collections/new-arrivals", "/about", "/contact", "/shipping", "/returns", "/size-guide", "/privacy", "/terms", "/account", "/wishlist"]
    .map((p) => ({ url: `${site.url}${p}`, lastModified: now }));
  const cols = [...APPROVED_COLLECTIONS].map((s) => ({ url: `${site.url}/collections/${s}`, lastModified: now }));
  const occ = OCCASIONS.map((o) => ({ url: `${site.url}/occasion/${o.toLowerCase().replaceAll(" ", "-")}`, lastModified: now }));
  const prods = products.map((p) => ({ url: `${site.url}/products/${p.handle}`, lastModified: new Date(p.createdAt) }));
  return [...statics, ...cols, ...occ, ...prods];
}
