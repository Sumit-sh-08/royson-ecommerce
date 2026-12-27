"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Heart, Minus, Plus, X, Maximize2, Ruler, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { inr, type Product } from "@/types/commerce";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductCard } from "./ProductCard";

export function ProductDetail({ product, related, all }: { product: Product; related: Product[]; all: Product[] }) {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const colors = useMemo(() => [...new Set(product.variants.map((v) => v.color))], [product]);
  const sizes = useMemo(() => [...new Set(product.variants.map((v) => v.size))], [product]);
  const [color, setColor] = useState(colors[0]);
  const [size, setSize] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [sizeGuide, setSizeGuide] = useState(false);
  const [error, setError] = useState("");
  const variant = product.variants.find((v) => v.color === color && v.size === size);
  const wished = wishlist.includes(product.id);
  const completeLook = all.filter((p) => p.occasion === product.occasion && p.id !== product.id && ["suits", "blazers", "formal-shirts", "pants"].includes(p.category)).slice(0, 4);

  useEffect(() => { try { const r = JSON.parse(localStorage.getItem("royson-recent") || "[]"); localStorage.setItem("royson-recent", JSON.stringify([product.handle, ...r.filter((x: string) => x !== product.handle)].slice(0, 8))); } catch {} }, [product.handle]);
  const pickColor = (c: string) => { setColor(c); setSize("");
    const vi = product.variants.find((v) => v.color === c && v.image); // variant-specific image
    if (vi?.image) { const i = product.images.findIndex((im) => im.url === vi.image!.url); if (i >= 0) setImgIdx(i); } };

  const pickSize = (s: string) => { setSize(s); setError(""); };
  const buy = (buyNow = false) => {
    if (!size) { setError("Please select a size."); document.getElementById("size-group")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (!variant?.available) { setError("This size is sold out."); return; }
    addToCart(product, variant, qty, buyNow);
  };

  return (
    <div className="pt-16">
      <nav aria-label="Breadcrumb" className="mx-auto max-w-[1500px] px-4 pt-5 text-[11px] tracking-[0.12em] text-neutral-500 md:px-8">
        <Link href="/" className="hover:underline">HOME</Link> / <Link href={`/collections/${product.category}`} className="hover:underline">{product.category.replaceAll("-", " ").toUpperCase()}</Link> / <span className="text-charcoal">{product.title.toUpperCase()}</span>
      </nav>
      <div className="mx-auto grid max-w-[1500px] gap-8 px-4 pb-20 pt-6 md:grid-cols-2 md:px-8 lg:gap-14">
        {/* Gallery */}
        <div>
          <div className="relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-ivory" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); }}
            onMouseEnter={() => setZoom(true)} onMouseLeave={() => setZoom(false)} onClick={() => setImgIdx(imgIdx)} role="img" aria-label={product.images[imgIdx]?.alt}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={product.images[imgIdx]?.url} alt={product.images[imgIdx]?.alt || product.title} className="h-full w-full object-cover transition-transform duration-300" style={{ transform: zoom ? "scale(1.8)" : "scale(1)", transformOrigin: origin }} />
            <button onClick={(e) => { e.stopPropagation(); setImgIdx((imgIdx + 1) % product.images.length); }} aria-label="Next image" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90"><ChevronRight size={18} /></button>
            <button onClick={(e) => { e.stopPropagation(); setImgIdx((imgIdx - 1 + product.images.length) % product.images.length); }} aria-label="Previous image" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90"><ChevronLeft size={18} /></button>
            <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-white/90 px-2.5 py-1.5 text-[10px] tracking-[0.12em]"><Maximize2 size={12} /> {imgIdx + 1}/{product.images.length}</span>
          </div>
          <div className="mt-3 flex gap-3">
            {product.images.map((im, i) => (
              <button key={`${im.url}-${i}`} onClick={() => setImgIdx(i)} aria-label={`View image ${i + 1}`} aria-pressed={i === imgIdx} className={`relative h-24 w-[72px] overflow-hidden bg-ivory ${i === imgIdx ? "ring-2 ring-charcoal" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="lg:sticky lg:top-24 lg:h-fit">
          <h1 className="font-serif text-3xl leading-tight md:text-4xl">{product.title}</h1>
          <p className="mt-3 text-lg">{inr(variant?.price ?? product.price)}
            {(variant?.compareAtPrice ?? product.compareAtPrice) && <span className="ml-3 text-base text-neutral-400 line-through">{inr((variant?.compareAtPrice ?? product.compareAtPrice)!)}</span>}
          </p>
          <p className="mt-1 text-xs text-neutral-500">{product.available ? "In stock — ships from India" : "Sold out"}</p>

          <div className="mt-7">
            <p className="text-[12px] tracking-[0.14em]">COLOUR — <span className="font-medium">{color}</span></p>
            <div className="mt-2.5 flex gap-2">{colors.map((c) => <button key={c} onClick={() => pickColor(c)} aria-label={`Colour ${c}`} aria-pressed={c === color} title={c} className={`h-9 w-9 rounded-full border ${c === color ? "ring-2 ring-charcoal ring-offset-2" : "border-line"}`} style={{ background: COLOR_HEX[c.toLowerCase()] || "#ccc" }} />)}</div>
          </div>

          <div className="mt-6" id="size-group">
            <div className="flex items-center justify-between">
              <p className="text-[12px] tracking-[0.14em]">SIZE {size && <>— <span className="font-medium">{size}</span></>}</p>
              <button onClick={() => setSizeGuide(true)} className="flex items-center gap-1.5 text-xs underline"><Ruler size={14} /> Size guide</button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Select size">
              {sizes.map((s) => { const v = product.variants.find((x) => x.color === color && x.size === s); const unavail = v && !v.available; return (
                <button key={s} role="radio" aria-checked={size === s} disabled={unavail} onClick={() => pickSize(s)}
                  className={`relative min-w-12 px-3 py-2.5 text-sm ring-offset-1 ${size === s ? "bg-charcoal text-white" : "border border-line hover:border-charcoal"} ${unavail ? "cursor-not-allowed text-neutral-300 line-through" : ""}`}>{s}</button>); })}
            </div>
            {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
          </div>

          <div className="mt-7 flex items-stretch gap-3">
            <div className="flex items-center border border-line">
              <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity" className="px-3 py-3"><Minus size={15} /></button>
              <span className="w-8 text-center text-sm" aria-live="polite">{qty}</span>
              <button onClick={() => setQty(qty + 1)} aria-label="Increase quantity" className="px-3 py-3"><Plus size={15} /></button>
            </div>
            <button onClick={() => buy(false)} className="flex-1 bg-charcoal py-3.5 text-[12px] tracking-[0.2em] text-white hover:bg-navy">ADD TO BAG</button>
            <button onClick={() => toggleWishlist(product.id)} aria-label="Toggle wishlist" aria-pressed={wished} className="flex w-12 items-center justify-center border border-line hover:border-charcoal"><Heart size={19} className={wished ? "fill-charcoal" : ""} /></button>
          </div>
          <button onClick={() => buy(true)} className="mt-3 w-full border border-charcoal py-3.5 text-[12px] tracking-[0.2em] hover:bg-ivory">BUY NOW</button>

          <div className="mt-8 divide-y divide-line border-y border-line">
            <Acc title="Details & fit" open>{product.description}{product.fit && <p className="mt-2">Fit: {product.fit}</p>}</Acc>
            <Acc title="Fabric & care">{product.fabric ? <p>Fabric: {product.fabric}. Dry clean recommended for tailored pieces; follow the care label inside the garment.</p> : <p>Follow the care label inside the garment.</p>}</Acc>
            <Acc title="Shipping & returns"><p>Tracked shipping calculated at checkout. See <Link href="/shipping" className="underline">Shipping &amp; Delivery</Link> and <Link href="/returns" className="underline">Returns &amp; Exchanges</Link>.</p></Acc>
          </div>
        </div>
      </div>

      {completeLook.length > 0 && (
        <section className="mx-auto max-w-[1500px] px-4 pb-4 md:px-8" aria-label="Complete the look">
          <h2 className="font-serif text-2xl md:text-3xl">Complete the look</h2>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{completeLook.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
      <section className="mx-auto max-w-[1500px] px-4 py-16 md:px-8" aria-label="You may also like">
        <h2 className="font-serif text-2xl md:text-3xl">You may also like</h2>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>

      {/* Sticky mobile bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-white px-4 py-3 lg:hidden">
        <div className="min-w-0"><p className="truncate text-xs">{product.title}</p><p className="text-sm">{inr(variant?.price ?? product.price)}</p></div>
        <button onClick={() => buy(false)} className="ml-auto flex-1 bg-charcoal py-3.5 text-[11px] tracking-[0.18em] text-white">ADD TO BAG{size ? ` — ${size}` : ""}</button>
      </div>

      {/* Size guide */}
      <AnimatePresence>
        {sizeGuide && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSizeGuide(false)} className="fixed inset-0 z-[80] bg-black/40" />
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="fixed inset-x-4 top-1/2 z-[81] mx-auto max-w-md -translate-y-1/2 bg-white p-6" role="dialog" aria-label="Size guide">
              <div className="flex justify-between"><h2 className="font-serif text-xl">Size guide</h2><button onClick={() => setSizeGuide(false)} aria-label="Close size guide"><X size={20} /></button></div>
              <table className="mt-4 w-full text-sm"><thead><tr className="border-b border-line text-left text-xs tracking-wider text-neutral-500"><th className="py-2">SIZE</th><th>CHEST (in)</th><th>WAIST (in)</th></tr></thead>
                <tbody>{[["38", "38", "32"], ["40", "40", "34"], ["42", "42", "36"], ["44", "44", "38"], ["46", "46", "40"]].map(([s, c, w]) => <tr key={s} className="border-b border-line"><td className="py-2.5">{s}</td><td>{c}</td><td>{w}</td></tr>)}</tbody></table>
              <p className="mt-3 flex gap-1.5 text-xs text-neutral-500"><Check size={14} /> Between sizes? Size up for tailored fits, down for relaxed fits.</p>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
const COLOR_HEX: Record<string, string> = { charcoal: "#333", navy: "#1C2836", white: "#fff", blue: "#7d9bbd", black: "#191919", sand: "#d6c2a3", olive: "#6b6f4e", camel: "#b08d57", stone: "#cfc8ba", tan: "#b98a5e", grey: "#9a9a9a", indigo: "#2c3e63", ecru: "#ece5d3", ivory: "#f5f1e6" };
function Acc({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [o, setO] = useState(!!open);
  return <div><button onClick={() => setO(!o)} aria-expanded={o} className="flex w-full items-center justify-between py-4 text-[12px] tracking-[0.16em]">{title.toUpperCase()}<Plus size={15} className={o ? "rotate-45 transition" : "transition"} /></button>{o && <div className="pb-5 text-sm leading-relaxed text-neutral-600">{children}</div>}</div>;
}
