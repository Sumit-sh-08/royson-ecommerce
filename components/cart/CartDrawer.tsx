"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { X, Minus, Plus, Trash2, ShoppingBag, Lock } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { inr } from "@/types/commerce";

export function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateQty, removeLine, applyDiscount, discount, live, checkout, checkoutBusy, checkoutError } = useStore();
  const [code, setCode] = useState(discount);
  const [msg, setMsg] = useState("");
  const subtotal = cart.lines.reduce((s, l) => s + l.price * l.qty, 0);
  const key = (l: (typeof cart.lines)[number]) => l.lineId || l.variantId;
  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} className="fixed inset-0 z-[60] bg-black/40" />
          <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.32, ease: "easeOut" }}
            className="fixed inset-y-0 right-0 z-[61] flex w-[92%] max-w-md flex-col bg-white" aria-label="Shopping bag">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="flex items-center gap-2 text-sm tracking-[0.18em]">SHOPPING BAG ({cart.lines.reduce((s, l) => s + l.qty, 0)})</h2>
              <button onClick={() => setCartOpen(false)} aria-label="Close bag" className="p-2"><X size={20} /></button>
            </div>
            {cart.lines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                <ShoppingBag size={32} className="text-neutral-300" />
                <p className="text-sm text-neutral-500">Your bag is empty.</p>
                <Link href="/collections/new-arrivals" onClick={() => setCartOpen(false)} className="mt-2 bg-charcoal px-6 py-3 text-[12px] tracking-[0.16em] text-white">START SHOPPING</Link>
              </div>
            ) : (
              <>
                <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
                  {cart.lines.map((l) => (
                    <li key={key(l)} className="flex gap-4 py-5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={l.image} alt="" className="h-24 w-[72px] shrink-0 object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2">
                          <Link href={`/products/${l.handle}`} onClick={() => setCartOpen(false)} className="text-sm leading-snug hover:underline">{l.title}</Link>
                          <button onClick={() => removeLine(key(l))} aria-label={`Remove ${l.title}`} className="text-neutral-400 hover:text-charcoal"><Trash2 size={16} /></button>
                        </div>
                        <p className="mt-1 text-xs text-neutral-500">{l.color} · Size {l.size}</p>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center border border-line">
                            <button onClick={() => updateQty(key(l), l.qty - 1)} aria-label="Decrease quantity" className="p-1.5"><Minus size={14} /></button>
                            <span className="w-8 text-center text-sm" aria-live="polite">{l.qty}</span>
                            <button onClick={() => updateQty(key(l), l.qty + 1)} aria-label="Increase quantity" className="p-1.5"><Plus size={14} /></button>
                          </div>
                          <span className="text-sm">{inr(l.price * l.qty)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-line px-6 py-5">
                  <form onSubmit={(e) => { e.preventDefault(); applyDiscount(code); setMsg(code ? "Code applied — Shopify calculates the final total at checkout." : ""); }} className="flex gap-2">
                    <label className="sr-only" htmlFor="discount">Discount code</label>
                    <input id="discount" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Discount code" className="min-w-0 flex-1 border border-line px-3 py-2.5 text-sm" />
                    <button className="border border-charcoal px-4 text-[11px] tracking-[0.14em]">APPLY</button>
                  </form>
                  {msg && <p className="mt-2 text-xs text-neutral-500">{msg}</p>}
                  <div className="mt-4 flex justify-between text-sm"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
                  <p className="mt-1 text-xs text-neutral-500">Shipping &amp; taxes calculated at checkout. {discount && <>Discount “{discount}” applied via Shopify.</>}</p>
                  {live ? (
                    <>
                      <button onClick={() => { void checkout(); }} disabled={checkoutBusy} className="mt-4 flex w-full items-center justify-center gap-2 bg-charcoal py-4 text-[12px] tracking-[0.2em] text-white hover:bg-navy disabled:cursor-wait disabled:opacity-70">
                        {checkoutBusy ? (<><span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> OPENING CHECKOUT…</>) : (<><Lock size={14} /> SECURE CHECKOUT</>)}
                      </button>
                      {checkoutError && <p role="alert" className="mt-2 text-xs leading-relaxed text-red-900">{checkoutError}</p>}
                    </>
                  ) : (
                    <>
                      <button onClick={() => { void checkout(); }} className="mt-4 flex w-full items-center justify-center gap-2 bg-charcoal py-4 text-[12px] tracking-[0.2em] text-white"><Lock size={14} /> CHECKOUT</button>
                      <p className="mt-2 text-center text-[11px] leading-relaxed text-neutral-500">Online checkout is unavailable at the moment. Please try again shortly — orders are completed securely through Shopify checkout.</p>
                      {checkoutError && <p role="alert" className="mt-2 text-xs leading-relaxed text-red-900">{checkoutError}</p>}
                    </>
                  )}
                  <Link href="/collections/new-arrivals" onClick={() => setCartOpen(false)} className="mt-3 block text-center text-xs underline">Continue shopping</Link>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
