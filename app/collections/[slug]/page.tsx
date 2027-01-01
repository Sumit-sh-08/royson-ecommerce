import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollectionProducts, getCollections } from "@/lib/commerce";
import { CollectionView } from "@/components/collections/CollectionView";
import { APPROVED_COLLECTIONS, CATEGORIES, img } from "@/lib/site";

export const dynamicParams = false;
export const revalidate = 60;
export async function generateStaticParams() {
  return [...APPROVED_COLLECTIONS, "new-arrivals"].map((slug) => ({ slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const col = getCollections().find((c) => c.handle === slug);
  const title = slug === "new-arrivals" ? "New Arrivals" : col?.title || "Collections";
  const description = slug === "new-arrivals" ? "The latest ROYSON tailoring — suits, shirts, pants and blazers cut clean for work, weddings and every day in between." : col?.description || "The latest premium menswear from ROYSON.";
  return { title, description, alternates: { canonical: `/collections/${slug}` }, openGraph: { title, description } };
}

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ fit?: string | string[]; occasion?: string | string[] }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] || "" : v || "");
  const breadcrumb = [
    { "@type": "ListItem", position: 1, name: "Home", item: "/" },
    { "@type": "ListItem", position: 2, name: slug === "new-arrivals" ? "New Arrivals" : CATEGORIES.find((c) => c.slug === slug)?.label || "Collections", item: `/collections/${slug}` },
  ];
  if (![...APPROVED_COLLECTIONS, "new-arrivals"].includes(slug as never)) notFound();
  const products = await getCollectionProducts(slug);
  const col = CATEGORIES.find((c) => c.slug === slug);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: breadcrumb }) }} />
      {slug === "new-arrivals" ? (
        <div className="pt-16">
          <div className="mx-auto max-w-[1500px] px-4 pt-8 md:px-8">
            <nav aria-label="Breadcrumb" className="text-[11px] tracking-[0.14em] text-neutral-500"><Link href="/" className="hover:underline">HOME</Link> / NEW ARRIVALS</nav>
            <h1 className="mt-3 text-[28px] font-medium leading-tight">New Arrivals</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600">The latest ROYSON tailoring — suits, shirts, pants and blazers cut clean for work, weddings and every day in between.</p>
          </div>
        </div>
      ) : (
        <div className="pt-16">
          <div className="relative flex h-[38vh] min-h-[260px] items-end overflow-hidden bg-navy">
            {col?.image && <Image src={img(col.image, 1800)} alt={col.label} fill priority sizes="100vw" className="object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <div className="relative z-10 mx-auto w-full max-w-[1500px] px-4 pb-8 text-white md:px-8">
              <nav aria-label="Breadcrumb" className="text-[11px] tracking-[0.14em] text-white/70"><Link href="/" className="hover:underline">HOME</Link> / {col?.label.toUpperCase()}</nav>
              <h1 className="mt-2 font-serif text-4xl md:text-6xl">{col?.label}</h1>
              {col && <p className="mt-2 max-w-md text-sm text-white/80">{col.blurb}</p>}
            </div>
          </div>
        </div>
      )}
      <Suspense fallback={<div className="mx-auto max-w-[1500px] animate-pulse px-4 py-10 md:px-8"><div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] bg-ivory" />)}</div></div>}>
        <CollectionView products={products} mode={slug === "new-arrivals" ? "new-arrivals" : "standard"} initialFit={first(sp.fit)} initialOccasion={first(sp.occasion)} />
      </Suspense>
    </>
  );
}
