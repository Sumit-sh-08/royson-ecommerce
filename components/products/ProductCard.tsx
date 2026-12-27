"use client";
import Image from "next/image";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { inr, type Product } from "@/types/commerce";
import { useStore } from "@/components/providers/StoreProvider";
import { useState } from "react";

const COLOR_HEX: Record<string, string> = { charcoal: "#333", navy: "#1C2836", white: "#fff", blue: "#7d9bbd", black: "#191919", sand: "#d6c2a3", olive: "#6b6f4e", camel: "#b08d57", stone: "#cfc8ba", tan: "#b98a5e", grey: "#9a9a9a", indigo: "#2c3e63", ecru: "#ece5d3", ivory: "#f5f1e6" };

export function ProductCard({ product }: { product: Product }) {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const [active, setActive] = useState(0);
  const wished = wishlist.includes(product.id);
  const colors = [...new Set(product.variants.map((v) => v.color))];
  const firstAvail = product.variants.find((v) => v.available) || product.variants[0];
  return (
    <article className="group">
      <div className="relative aspect-[3/4] overflow-hidden bg-ivory" onMouseEnter={() => setActive(1)} onMouseLeave={() => setActive(0)}>
        <Link href={`/products/${product.handle}`} aria-label={product.title} className="block h-full w-full">
          {product.images.map((im, i) => (
            <Image key={`${im.url}-${i}`} src={im.url} alt={im.alt} fill sizes="(max-width:768px) 50vw, 25vw"
              className={`object-cover transition-all duration-700 group-hover:scale-[1.03] ${i === active ? "opacity-100" : "opacity-0"}`} />
          ))}
        </Link>
        <button onClick={() => toggleWishlist(product.id)} aria-label={wished ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wished}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 backdrop-blur transition hover:scale-110">
          <Heart size={17} className={wished ? "fill-charcoal text-charcoal" : "text-charcoal"} />
        </button>
        {product.compareAtPrice && <span className="absolute left-3 top-3 bg-navy px-2 py-1 text-[10px] tracking-[0.14em] text-white">-{Math.round((1 - product.price / product.compareAtPrice) * 100)}%</span>}
        {firstAvail && (
          <button onClick={() => addToCart(product, firstAvail)} disabled={!firstAvail.available}
            className="absolute inset-x-0 bottom-0 flex translate-y-0 items-center justify-center gap-1 bg-charcoal/90 py-3 text-[11px] tracking-[0.18em] text-white backdrop-blur transition-transform duration-300 disabled:opacity-50 lg:translate-y-full lg:group-hover:translate-y-0">
            <Plus size={14} /> QUICK ADD — {firstAvail.size}
          </button>
        )}
      </div>
      <div className="pt-3">
        <div className="flex items-center gap-1.5" aria-label={`Colours: ${colors.join(", ")}`}>
          {colors.slice(0, 5).map((c) => <span key={c} title={c} className="h-3 w-3 rounded-full border border-line" style={{ background: COLOR_HEX[c.toLowerCase()] || "#ccc" }} />)}
          <span className="text-[11px] text-neutral-500">{colors.length} colour{colors.length > 1 ? "s" : ""}</span>
        </div>
        <Link href={`/products/${product.handle}`} className="mt-1.5 block text-[13px] leading-snug hover:underline">{product.title}</Link>
        <p className="mt-0.5 text-[13px]">
          <span>{inr(product.price)}</span>
          {product.compareAtPrice && <span className="ml-2 text-neutral-400 line-through">{inr(product.compareAtPrice)}</span>}
        </p>
        {!product.available && <p className="text-[11px] text-neutral-500">Sold out</p>}
      </div>
    </article>
  );
}
