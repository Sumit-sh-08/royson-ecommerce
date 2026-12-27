import { Suspense } from "react";
import { searchProducts } from "@/lib/commerce";
import { ProductCard } from "@/components/products/ProductCard";
export const dynamic = "force-dynamic";
async function Results({ q }: { q: string }) {
  const results = await searchProducts(q);
  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-20 pt-10 md:px-8">
      <h1 className="font-serif text-3xl md:text-4xl">{q ? <>Results for “{q}”</> : "Search"}</h1>
      <p className="mt-2 text-sm text-neutral-500">{results.length} product{results.length !== 1 ? "s" : ""} found</p>
      {results.length === 0 ? <p className="py-16 text-center text-sm text-neutral-500">No matches. Try “suit”, “shirt” or “chino”.</p> :
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">{results.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
    </div>
  );
}
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  return <div className="pt-16"><Suspense fallback={<p className="px-4 pt-10 text-sm">Searching…</p>}><Results q={q} /></Suspense></div>;
}
