import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, getProducts } from "@/lib/commerce";
import { ProductDetail } from "@/components/products/ProductDetail";
import { site } from "@/lib/site";
import { inr } from "@/types/commerce";
import { getPublicContactInfo } from "@/lib/contact/config";

// New Shopify products render on demand (not in generateStaticParams) and
// every page refreshes from Shopify at most once a minute.
export const dynamicParams = true;
export const revalidate = 60;

export async function generateStaticParams() { const ps = await getProducts(); return ps.map((p) => ({ handle: p.handle })); }
export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params; const p = await getProduct(handle); if (!p) return {};
  const title = p.title; const description = p.description.slice(0, 155);
  return { title, description, alternates: { canonical: `/products/${p.handle}` },
    openGraph: { title, description, type: "website", images: [{ url: p.images[0]?.url || "" }] },
    twitter: { card: "summary_large_image", title, description, images: [p.images[0]?.url || ""] } };
}
export default async function ProductPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const product = await getProduct(handle); if (!product) notFound();
  const all = await getProducts();
  const related = all.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);
  const categoryName = product.category.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: product.title, description: product.description,
    image: product.images.map((i) => i.url), brand: { "@type": "Brand", name: site.name }, sku: product.variants[0]?.sku,
    offers: { "@type": "Offer", url: `${site.url}/products/${product.handle}`, priceCurrency: "INR", price: product.price, availability: product.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${site.url}/` },
      { "@type": "ListItem", position: 2, name: categoryName, item: `${site.url}/collections/${product.category}` },
      { "@type": "ListItem", position: 3, name: product.title, item: `${site.url}/products/${product.handle}` },
    ] },
  };
  void inr;
  const contact = getPublicContactInfo();
  return (<><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} /><ProductDetail product={product} related={related} all={all} whatsappUrl={contact.whatsappUrl} businessEmail={contact.email} /></>);
}
