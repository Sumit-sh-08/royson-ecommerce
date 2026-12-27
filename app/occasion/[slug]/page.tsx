import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getProducts } from "@/lib/commerce";
import { ProductCard } from "@/components/products/ProductCard";
import { OCCASIONS } from "@/data/demo";
import { img } from "@/lib/site";

export const dynamicParams = false;
export const revalidate = 60;
export function generateStaticParams() { return OCCASIONS.map((o) => ({ slug: o.toLowerCase().replaceAll(" ", "-") })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const title = OCCASIONS.find((o) => o.toLowerCase().replaceAll(" ", "-") === slug) || "Occasion";
  return { title: `${title} — Men's Clothing`, description: `Shop ${title.toLowerCase()} from approved men's categories.`, alternates: { canonical: `/occasion/${slug}` } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const occasion = OCCASIONS.find((o) => o.toLowerCase().replaceAll(" ", "-") === slug) || "Business Wear";
  const products = (await getProducts()).filter((p) => p.occasion === occasion);
  return (
    <div className="pt-16">
      <div className="relative flex h-[36vh] min-h-[240px] items-end overflow-hidden bg-charcoal">
        <Image src={img("1519085360753-af0119f7cbe7", 1800)} alt={occasion} fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-[1500px] px-4 pb-8 text-white md:px-8">
          <p className="text-[11px] tracking-[0.18em] text-white/70"><Link href="/" className="hover:underline">HOME</Link> / SHOP BY OCCASION</p>
          <h1 className="mt-2 font-serif text-4xl md:text-6xl">{occasion}</h1>
          <p className="mt-2 text-sm text-white/80">{products.length} products</p>
        </div>
      </div>
      <div className="mx-auto max-w-[1500px] px-4 py-12 md:px-8">
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
        {products.length === 0 && <p className="py-16 text-center text-sm text-neutral-500">New pieces for {occasion.toLowerCase()} are on the way.</p>}
      </div>
    </div>
  );
}
