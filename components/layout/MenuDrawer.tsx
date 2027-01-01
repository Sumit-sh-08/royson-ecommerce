"use client";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { Search, User, Heart, ShoppingBag, X } from "lucide-react";
import { site, CATEGORIES } from "@/lib/site";
import { useStore } from "@/components/providers/StoreProvider";

// Hamburger menu drawer. Loaded dynamically by Header on first open so the
// animation library isn't in the initial bundle for pages where the menu
// is never opened; once mounted it stays mounted for the close animation.
export function MenuDrawer({ open, onClose, onSearch }: { open: boolean; onClose: () => void; onSearch: () => void }) {
  const { cart, setCartOpen, wishlist } = useStore();
  const count = cart.lines.reduce((s, l) => s + l.qty, 0);
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-black/40" />
          <motion.aside initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "tween", duration: 0.3, ease: "easeOut" }}
            className="fixed inset-y-0 left-0 z-50 flex w-[85%] max-w-sm flex-col bg-white" aria-label="Menu">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="flex flex-col items-end leading-none">
                <span className="font-serif text-lg tracking-[0.28em]">{site.name}</span>
                <span className="mt-[2px] -mr-[0.3em] text-[7px] font-medium tracking-[0.58em]">TAILORS</span>
              </span>
              <button onClick={onClose} aria-label="Close menu" className="p-2"><X size={22} /></button>
            </div>
            <div className="flex gap-2 px-5 py-4">
              <button onClick={() => { onClose(); onSearch(); }} className="flex flex-1 items-center gap-2 border border-line px-3 py-2.5 text-sm text-neutral-500"><Search size={16} /> Search products…</button>
            </div>
            <nav className="flex-1 overflow-y-auto px-5 pb-6" aria-label="Menu categories">
              <Link href="/collections/new-arrivals" onClick={onClose} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">New Arrivals</Link>
              {CATEGORIES.map((c) => (
                <Link key={c.slug} href={`/collections/${c.slug}`} onClick={onClose} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">{c.label}</Link>
              ))}
              <Link href="/collections" onClick={onClose} className="-mx-2 block border-b border-line px-2 py-4 text-[20px] font-medium focus-visible:bg-ivory focus-visible:outline-none">Collections</Link>
              <Link href="/collections/blazers" onClick={onClose} className="group relative mt-6 block aspect-[16/10] overflow-hidden" aria-label="The Evening Edit — shop blazers">
                <Image src="/images/sophisticated-brown-suit-landscape.jpg" alt="The Evening Edit — brown suit" fill sizes="85vw" className="object-cover object-[62%_center] transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute bottom-3 left-3 text-[15px] font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">The Evening Edit</span>
              </Link>
              <p className="mt-4 text-[12px] leading-relaxed text-neutral-500">{site.tagline}</p>
            </nav>
            <div className="grid grid-cols-3 border-t border-line text-center text-[12px]">
              <Link href="/account" onClick={onClose} className="flex flex-col items-center gap-1 py-3"><User size={19} />Account</Link>
              <Link href="/wishlist" onClick={onClose} className="flex flex-col items-center gap-1 py-3"><Heart size={19} />Wishlist ({wishlist.length})</Link>
              <button onClick={() => { onClose(); setCartOpen(true); }} className="flex flex-col items-center gap-1 py-3"><ShoppingBag size={19} />Bag ({count})</button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
