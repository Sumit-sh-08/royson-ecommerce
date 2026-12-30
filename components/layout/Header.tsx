"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, User, Heart, ShoppingBag, Menu, X } from "lucide-react";
import { site, CATEGORIES } from "@/lib/site";
import { useStore } from "@/components/providers/StoreProvider";
import dynamic from "next/dynamic";

const SearchOverlay = dynamic(
  () => import("@/components/search/SearchOverlay").then((m) => m.SearchOverlay),
  { ssr: false },
);

export function Header() {
  const pathname = usePathname();
  const { cart, setCartOpen, wishlist } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const overHero = pathname === "/" && !scrolled;
  const count = cart.lines.reduce((s, l) => s + l.qty, 0);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 128);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) { setPrevPath(pathname); setMobileOpen(false); }
  useEffect(() => { document.body.style.overflow = mobileOpen || searchOpen ? "hidden" : ""; }, [mobileOpen, searchOpen]);

  const tone = overHero ? "text-white" : "text-charcoal";
  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-40 transition-colors duration-[280ms] ease ${overHero ? "bg-transparent" : "border-b border-line bg-white"}`}>
        <div className="relative mx-auto flex h-16 max-w-[1500px] items-center px-4 md:px-8">
          <button className={`p-2 transition hover:opacity-70 ${tone}`} onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <button onClick={() => { setSearchMounted(true); setSearchOpen(true); }} aria-label="Search" className={`p-2 transition hover:opacity-70 ${tone}`}><Search size={20} /></button>
          <Link href="/" aria-label={`${site.name} Tailors — home`} className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-end whitespace-nowrap leading-none ${tone}`}>
            <span className="font-serif text-[19px] tracking-[0.22em] md:text-[22px] md:tracking-[0.28em]">{site.name}</span>
            <span className="mt-[3px] -mr-[0.34em] text-[8px] font-medium tracking-[0.62em] md:text-[9px]">TAILORS</span>
          </Link>
          <div className={`ml-auto flex items-center gap-1 ${tone}`}>
            <Link href="/account" aria-label="Account" className="hidden p-2 hover:opacity-70 sm:block"><User size={20} /></Link>
            <Link href="/wishlist" aria-label={`Wishlist, ${wishlist.length} items`} className="relative p-2 hover:opacity-70">
              <Heart size={20} />{wishlist.length > 0 && <Badge n={wishlist.length} />}
            </Link>
            <button onClick={() => setCartOpen(true)} aria-label={`Shopping bag, ${count} items`} className="relative p-2 hover:opacity-70">
              <ShoppingBag size={20} />{count > 0 && <Badge n={count} />}
            </button>
          </div>
        </div>
      </header>

      {/* Menu drawer (hamburger, all screen sizes) */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} className="fixed inset-0 z-50 bg-black/40" />
            <motion.aside initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.3, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 z-50 flex w-[85%] max-w-sm flex-col bg-white" aria-label="Menu">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <span className="flex flex-col items-end leading-none">
                  <span className="font-serif text-lg tracking-[0.28em]">{site.name}</span>
                  <span className="mt-[2px] -mr-[0.3em] text-[7px] font-medium tracking-[0.58em]">TAILORS</span>
                </span>
                <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-2"><X size={22} /></button>
              </div>
              <div className="flex gap-2 px-5 py-4">
                <button onClick={() => { setMobileOpen(false); setSearchOpen(true); }} className="flex flex-1 items-center gap-2 border border-line px-3 py-2.5 text-sm text-neutral-500"><Search size={16} /> Search products…</button>
              </div>
              <nav className="flex-1 overflow-y-auto px-5 pb-6" aria-label="Menu categories">
                <Link href="/collections/new-arrivals" onClick={() => setMobileOpen(false)} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">New Arrivals</Link>
                {CATEGORIES.map((c) => (
                  <Link key={c.slug} href={`/collections/${c.slug}`} onClick={() => setMobileOpen(false)} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">{c.label}</Link>
                ))}
                <Link href="/collections" onClick={() => setMobileOpen(false)} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">Collections</Link>
                <Link href="/collections/blazers" onClick={() => setMobileOpen(false)} className="group relative mt-6 block aspect-[16/10] overflow-hidden" aria-label="The Evening Edit — shop blazers">
                  <Image src="/images/sophisticated-brown-suit-landscape.jpg" alt="The Evening Edit — brown suit" fill sizes="85vw" className="object-cover object-[62%_center] transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute bottom-3 left-3 text-[15px] font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">The Evening Edit</span>
                </Link>
                <p className="mt-4 text-[12px] leading-relaxed text-neutral-500">{site.tagline}</p>
              </nav>
              <div className="grid grid-cols-3 border-t border-line text-center text-[12px]">
                <Link href="/account" onClick={() => setMobileOpen(false)} className="flex flex-col items-center gap-1 py-3"><User size={19} />Account</Link>
                <Link href="/wishlist" onClick={() => setMobileOpen(false)} className="flex flex-col items-center gap-1 py-3"><Heart size={19} />Wishlist ({wishlist.length})</Link>
                <button onClick={() => { setMobileOpen(false); setCartOpen(true); }} className="flex flex-col items-center gap-1 py-3"><ShoppingBag size={19} />Bag ({count})</button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      {searchMounted && <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />}
    </>
  );
}
function Badge({ n }: { n: number }) {
  return <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-navy px-1 text-[9px] text-white">{n}</span>;
}
