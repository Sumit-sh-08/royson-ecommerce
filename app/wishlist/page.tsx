"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { getProducts } from "@/lib/commerce/client-demo";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "@/components/products/ProductCard";
import type { Product } from "@/types/commerce";

export default function WishlistPage() {
  const { wishlist } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => { getProducts().then(setProducts); }, []);
  const saved = products.filter((p) => wishlist.includes(p.id));
  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-20 pt-28 md:px-8">
      <h1 className="font-serif text-4xl md:text-5xl">Wishlist</h1>
      <p className="mt-2 text-sm text-neutral-500">Saved on this device. Sign in with Shopify Customer Accounts to sync across devices (requires a small sync backend — see README).</p>
      {saved.length === 0 ? (
        <div className="py-20 text-center"><Heart className="mx-auto text-neutral-300" size={36} /><p className="mt-4 text-sm text-neutral-500">Nothing saved yet. Tap the heart on any product.</p>
          <Link href="/collections/new-arrivals" className="mt-5 inline-block bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white">DISCOVER NEW ARRIVALS</Link></div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">{saved.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      )}
    </div>
  );
}
