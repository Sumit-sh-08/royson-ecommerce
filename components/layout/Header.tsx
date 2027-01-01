"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, User, Heart, ShoppingBag, Menu } from "lucide-react";
import { site } from "@/lib/site";
import { useStore } from "@/components/providers/StoreProvider";
import dynamic from "next/dynamic";

const SearchOverlay = dynamic(
  () => import("@/components/search/SearchOverlay").then((m) => m.SearchOverlay),
  { ssr: false },
);

// Menu drawer (and its animation library) loads only on first open.
const MenuDrawer = dynamic(
  () => import("./MenuDrawer").then((m) => m.MenuDrawer),
  { ssr: false },
);

export function Header() {
  const pathname = usePathname();
  const { cart, setCartOpen, wishlist } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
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
          <button className={`p-2 transition hover:opacity-70 ${tone}`} onClick={() => { setMenuMounted(true); setMobileOpen(true); }} aria-label="Open menu"><Menu size={22} /></button>
          <button onClick={() => { setSearchMounted(true); setSearchOpen(true); }} aria-label="Search" className={`p-2 transition hover:opacity-70 ${tone}`}><Search size={20} /></button>
          <Link href="/" aria-label="ROYSON TAILORS" className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-end whitespace-nowrap leading-none ${tone}`}>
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

      {/* Menu drawer (hamburger, all screen sizes) — lazy chunk, see MenuDrawer */}
      {menuMounted && (
        <MenuDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} onSearch={() => setSearchOpen(true)} />
      )}
      {searchMounted && <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />}
    </>
  );
}
function Badge({ n }: { n: number }) {
  return <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-navy px-1 text-[9px] text-white">{n}</span>;
}
