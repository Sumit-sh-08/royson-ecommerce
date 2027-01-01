"use client";
import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { SlidersHorizontal, X, ChevronDown, Heart, Plus } from "lucide-react";
import { inr, type Product } from "@/types/commerce";
import { priceRange, effectiveMaxPrice } from "@/lib/commerce/filter";
import { ProductCard } from "@/components/products/ProductCard";
import { useStore } from "@/components/providers/StoreProvider";

const COLOR_HEX: Record<string, string> = { charcoal: "#333", navy: "#1C2836", white: "#fff", blue: "#7d9bbd", black: "#191919", sand: "#d6c2a3", olive: "#6b6f4e", camel: "#b08d57", stone: "#cfc8ba", tan: "#b98a5e", grey: "#9a9a9a", indigo: "#2c3e63", ecru: "#ece5d3", ivory: "#f5f1e6" };

type Sort = "featured" | "newest" | "price-asc" | "price-desc" | "bestselling";
const SORTS: [Sort, string][] = [["featured", "Featured"], ["newest", "Newest"], ["price-asc", "Price: Low to High"], ["price-desc", "Price: High to Low"], ["bestselling", "Bestselling"]];

// Initial fit/occasion filters arrive as server-passed props (not
// useSearchParams) so the grid server-renders immediately instead of
// waiting behind a Suspense skeleton for hydration — better LCP/CLS.
export function CollectionView({ products, mode = "standard", initialFit = "", initialOccasion = "" }: { products: Product[]; mode?: "standard" | "new-arrivals"; initialFit?: string; initialOccasion?: string }) {
  const isNew = mode === "new-arrivals";
  const [sort, setSort] = useState<Sort>("featured");
  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [fits, setFits] = useState<string[]>(initialFit ? [initialFit] : []);
  const [fabrics, setFabrics] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>(initialOccasion ? [initialOccasion] : []);
  // null = no cap: every eligible product shows by default, whatever its
  // price. The slider only constrains once the shopper moves it.
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [shown, setShown] = useState(12);
  const [layout, setLayout] = useState<"dense" | "wide">("dense");
  const [faq, setFaq] = useState<number | null>(0);

  const facets = useMemo(() => ({
    sizes: [...new Set(products.flatMap((p) => p.variants.map((v) => v.size)))].sort(),
    colors: [...new Set(products.flatMap((p) => p.variants.map((v) => v.color)))].sort(),
    fits: [...new Set(products.map((p) => p.fit).filter(Boolean) as string[])].sort(),
    fabrics: [...new Set(products.map((p) => p.fabric).filter(Boolean) as string[])].sort(),
    occasions: [...new Set(products.map((p) => p.occasion).filter(Boolean) as string[])].sort(),
    // Dynamic range from actual Shopify prices — no hardcoded ceiling.
    ...priceRange(products),
  }), [products]);
  const effectiveMax = effectiveMaxPrice(maxPrice, facets.max);

  const filtered = useMemo(() => {
    let list = products.filter((p) =>
      (!sizes.length || p.variants.some((v) => sizes.includes(v.size) && v.available)) &&
      (!colors.length || p.variants.some((v) => colors.includes(v.color))) &&
      (!fits.length || (p.fit && fits.includes(p.fit))) &&
      (!fabrics.length || (p.fabric && fabrics.includes(p.fabric))) &&
      (!occasions.length || (p.occasion && occasions.includes(p.occasion))) &&
      p.price <= effectiveMax && (!inStockOnly || p.available));
    list = [...list].sort((a, b) =>
      sort === "price-asc" ? a.price - b.price : sort === "price-desc" ? b.price - a.price :
      sort === "newest" ? +new Date(b.createdAt) - +new Date(a.createdAt) :
      sort === "bestselling" ? Number(b.bestselling || false) - Number(a.bestselling || false) : 0);
    return list;
  }, [products, sizes, colors, fits, fabrics, occasions, effectiveMax, inStockOnly, sort]);

  const priceActive = maxPrice !== null && maxPrice < facets.max;
  const activeCount = sizes.length + colors.length + fits.length + fabrics.length + occasions.length + (inStockOnly ? 1 : 0) + (priceActive ? 1 : 0);
  const clear = () => { setSizes([]); setColors([]); setFits([]); setFabrics([]); setOccasions([]); setInStockOnly(false); setMaxPrice(null); setShown(12); };
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const Filters = (
    <div className="space-y-7">
      <Group title="Size">{facets.sizes.map((s) => <Check key={s} label={s} on={sizes.includes(s)} fn={() => toggle(sizes, setSizes, s)} />)}</Group>
      <Group title="Colour">{facets.colors.map((s) => <Check key={s} label={s} on={colors.includes(s)} fn={() => toggle(colors, setColors, s)} />)}</Group>
      <Group title="Fit">{facets.fits.map((s) => <Check key={s} label={s} on={fits.includes(s)} fn={() => toggle(fits, setFits, s)} />)}</Group>
      <Group title="Fabric">{facets.fabrics.map((s) => <Check key={s} label={s} on={fabrics.includes(s)} fn={() => toggle(fabrics, setFabrics, s)} />)}</Group>
      <Group title="Occasion">{facets.occasions.map((s) => <Check key={s} label={s} on={occasions.includes(s)} fn={() => toggle(occasions, setOccasions, s)} />)}</Group>
      <Group title="Price">
        <label className="text-sm text-neutral-600" htmlFor="price-range">Up to ₹{effectiveMax.toLocaleString("en-IN")}</label>
        <input id="price-range" type="range" min={facets.min} max={facets.max} step={500} value={effectiveMax} onChange={(e) => setMaxPrice(+e.target.value)} className="mt-2 w-full accent-[#191919]" />
      </Group>
      <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} className="h-4 w-4 accent-[#191919]" /> In stock only</label>
      {activeCount > 0 && <button onClick={clear} className="text-xs tracking-[0.12em] underline">CLEAR ALL ({activeCount})</button>}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-20 md:px-8">
      <div className="sticky top-16 z-30 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
        {isNew ? (
          <>
            <div className="flex items-center gap-1" role="group" aria-label="Switch layout">
              <button onClick={() => setLayout("dense")} aria-pressed={layout === "dense"} aria-label="Dense grid" className={`p-2 ${layout === "dense" ? "opacity-100" : "opacity-35 hover:opacity-70"}`}>
                <span className="grid grid-cols-2 gap-[2px]"><i className="block h-[7px] w-[7px] bg-current" /><i className="block h-[7px] w-[7px] bg-current" /><i className="block h-[7px] w-[7px] bg-current" /><i className="block h-[7px] w-[7px] bg-current" /></span>
              </button>
              <button onClick={() => setLayout("wide")} aria-pressed={layout === "wide"} aria-label="Wide grid" className={`p-2 ${layout === "wide" ? "opacity-100" : "opacity-35 hover:opacity-70"}`}>
                <span className="flex gap-[2px]"><i className="block h-[16px] w-[7px] bg-current" /><i className="block h-[16px] w-[7px] bg-current" /></span>
              </button>
            </div>
            <div className="flex items-center gap-4">
              <p className="hidden text-xs text-neutral-500 sm:block">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</p>
              <button onClick={() => setDrawer(true)} className="flex items-center gap-2 text-[12px] tracking-[0.14em]"><SlidersHorizontal size={16} /> FILTER {activeCount > 0 && `(${activeCount})`}</button>
              <label className="flex items-center gap-2 text-xs">
                <span className="hidden sm:inline">Sort</span>
                <span className="relative flex items-center">
                  <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="appearance-none border border-line bg-white py-2 pl-3 pr-8 text-[13px]">
                    {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select><ChevronDown size={14} className="pointer-events-none absolute right-2" />
                </span>
              </label>
            </div>
          </>
        ) : (
          <>
            <button onClick={() => setDrawer(true)} className="flex items-center gap-2 text-[12px] tracking-[0.14em] lg:hidden"><SlidersHorizontal size={16} /> FILTER {activeCount > 0 && `(${activeCount})`}</button>
            <p className="text-xs text-neutral-500">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</p>
            <label className="flex items-center gap-2 text-xs">
              <span className="hidden sm:inline">Sort</span>
              <span className="relative flex items-center">
                <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="appearance-none border border-line bg-white py-2 pl-3 pr-8 text-[13px]">
                  {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select><ChevronDown size={14} className="pointer-events-none absolute right-2" />
              </span>
            </label>
          </>
        )}
      </div>
      <div className="flex gap-10 pt-8">
        {!isNew && <aside className="sticky top-32 hidden h-fit w-56 shrink-0 lg:block" aria-label="Filters">{Filters}</aside>}
        <div className="min-w-0 flex-1">
          {filtered.length === 0 ? (
            <div className="py-20 text-center"><p className="font-serif text-2xl">Nothing matches those filters.</p><button onClick={clear} className="mt-4 text-xs tracking-[0.16em] underline">CLEAR FILTERS</button></div>
          ) : (
            <>
              {isNew ? (
                <div className={`grid grid-cols-2 gap-x-3 gap-y-8 ${layout === "dense" ? "md:grid-cols-4" : ""}`}>
                  {filtered.slice(0, shown).map((p) => <SuitsupplyTile key={p.id} product={p} />)}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3">
                  {filtered.slice(0, shown).map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              )}
              {shown < filtered.length && <div className="mt-12 text-center"><button onClick={() => setShown((s) => s + 12)} className="border border-charcoal px-8 py-3.5 text-[11px] tracking-[0.2em] hover:bg-charcoal hover:text-white">LOAD MORE ({filtered.length - shown} remaining)</button></div>}
            </>
          )}
        </div>
      </div>
      {isNew && (
        <div className="mx-auto max-w-3xl pb-4 pt-16">
          <h2 className="text-lg font-medium">More New Arrivals</h2>
          <p className="mt-4 text-sm leading-relaxed text-neutral-600">
            Our newest pieces bring together clean tailoring and honest fabrics — wool-blend suits cut for the boardroom, cotton poplin shirts for the working week, and tapered pants that carry you from office to evening. Every style is pattern-cut for a clean line and finished properly, so it works as hard as you do.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-neutral-600">
            New styles land throughout the season and appear here automatically as they are added to our store — browse by fit, fabric, or occasion using the filters above, or head to the <Link href="/collections/suits" className="underline underline-offset-4">Suits</Link>, <Link href="/collections/formal-shirts" className="underline underline-offset-4">Formal Shirts</Link> and <Link href="/collections/blazers" className="underline underline-offset-4">Blazers</Link> collections to explore the fuller range.
          </p>
          <h2 className="mt-12 text-lg font-medium">New Arrivals FAQ</h2>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {([
              ["What makes ROYSON new arrivals different?", "Each piece is cut from fabrics chosen for drape and durability — wool blends for suits and blazers, breathable cotton and linen for shirting — with half-canvassed construction on tailored pieces. No filler styles: if it is in new arrivals, it has earned its place in the permanent range."],
              ["How often are new arrivals added?", "Regularly through the season, straight from our Shopify store — a style added there appears in this section within about a minute, no separate website update needed."],
              ["Can I return a new arrival?", "Yes. Every order ships tracked via Shopify checkout with our standard returns and exchanges policy — see Shipping & Returns for details, and our Size Guide if you are between sizes."],
            ] as const).map(([q, a], i) => (
              <div key={q}>
                <button onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i} className="flex w-full items-center justify-between gap-4 py-4 text-left text-[15px] font-medium">
                  <span>{i + 1}. {q}</span>
                  <Plus size={16} className={`shrink-0 transition-transform ${faq === i ? "rotate-45" : ""}`} />
                </button>
                {faq === i && <p className="pb-5 text-sm leading-relaxed text-neutral-600">{a}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} className={`fixed inset-0 z-[60] bg-black/40 ${isNew ? "" : "lg:hidden"}`} />
            <motion.aside initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.3 }} className={`fixed inset-y-0 left-0 z-[61] flex w-[88%] max-w-sm flex-col bg-white ${isNew ? "" : "lg:hidden"}`} aria-label="Filters">
              <div className="flex items-center justify-between border-b border-line px-5 py-4"><span className="text-sm tracking-[0.16em]">FILTERS</span><button onClick={() => setDrawer(false)} aria-label="Close filters" className="p-2"><X size={20} /></button></div>
              <div className="flex-1 overflow-y-auto px-5 py-6">{Filters}</div>
              <div className="border-t border-line p-4"><button onClick={() => setDrawer(false)} className="w-full bg-charcoal py-3.5 text-[12px] tracking-[0.18em] text-white">SHOW {filtered.length} PRODUCTS</button></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
// Suitsupply-style PLP tile: tall portrait image, plain title/fabric/price
// stack, colour dots, and an underlined "Customize" link to the product page.
function SuitsupplyTile({ product }: { product: Product }) {
  const { wishlist, toggleWishlist } = useStore();
  const wished = wishlist.includes(product.id);
  const colors = [...new Set(product.variants.map((v) => v.color))];
  const href = `/products/${product.handle}`;
  return (
    <div>
      <div className="group relative aspect-[5/6] overflow-hidden bg-[#efefef]">
        <Link href={href} aria-label={product.title} className="block h-full w-full">
          {product.images[0] && <Image src={product.images[0].url} alt={product.images[0].alt} fill sizes="(max-width:768px) 50vw, 25vw" className="object-cover object-top" />}
          {product.images[1] && <Image src={product.images[1].url} alt="" fill sizes="(max-width:768px) 50vw, 25vw" className="object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        </Link>
        <button onClick={() => toggleWishlist(product.id)} aria-label={wished ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={wished}
          className="absolute right-2 top-2 rounded-full bg-white/85 p-1.5 opacity-0 transition hover:scale-110 focus:opacity-100 group-hover:opacity-100">
          <Heart size={15} className={wished ? "fill-charcoal text-charcoal" : "text-charcoal"} />
        </button>
      </div>
      <div className="pt-3">
        <Link href={href} className="block min-h-[2.6em] text-[13px] leading-snug line-clamp-2">{product.title}</Link>
        <p className="mt-0.5 text-[12px] text-neutral-500">{[product.fabric, product.fit].filter(Boolean).join(" · ")}</p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[13px]">
            {inr(product.price)}
            {product.compareAtPrice && <span className="ml-2 text-neutral-500 line-through">{inr(product.compareAtPrice)}</span>}
          </p>
          <span className="flex items-center gap-1" aria-label={`Colours: ${colors.join(", ")}`}>
            {colors.slice(0, 4).map((c) => <span key={c} title={c} className="h-2.5 w-2.5 rounded-full border border-line" style={{ background: COLOR_HEX[c.toLowerCase()] || "#ccc" }} />)}
          </span>
        </div>
        <Link href={href} className="mt-1.5 inline-block text-[12px] underline underline-offset-4 hover:no-underline">Customize</Link>
        {!product.available && <p className="mt-1 text-[11px] text-neutral-500">Sold out</p>}
      </div>
    </div>
  );
}
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return <div><button onClick={() => setOpen(!open)} aria-expanded={open} className="mb-3 flex w-full items-center justify-between text-[12px] tracking-[0.18em]">{title.toUpperCase()}<ChevronDown size={14} className={open ? "rotate-180 transition" : "transition"} /></button>{open && <div className="space-y-2">{children}</div>}</div>;
}
function Check({ label, on, fn }: { label: string; on: boolean; fn: () => void }) {
  return <label className="flex cursor-pointer items-center gap-2.5 text-sm text-neutral-700 hover:text-charcoal"><input type="checkbox" checked={on} onChange={fn} className="h-4 w-4 accent-[#191919]" />{label}</label>;
}
