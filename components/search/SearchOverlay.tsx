"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Search, X, Clock, ArrowRight, Loader2 } from "lucide-react";
import { inr } from "@/types/commerce";
import { CATEGORIES } from "@/lib/site";

type Hit = { handle: string; title: string; price: number; category: string; image: string };
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("royson-recent-searches") || "[]"); } catch { return []; } });
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 60); }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, hits.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [open, hits.length, onClose]);

  const run = useCallback((value: string) => {
    setQ(value); setCursor(0);
    if (timer.current) clearTimeout(timer.current);
    if (!value.trim()) { setHits([]); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(value)}`);
        if (!r.ok) throw new Error();
        setHits(await r.json()); setError(false);
      } catch { setError(true); setHits([]); } finally { setLoading(false); }
    }, 180);
  }, []);

  const saveRecent = (term: string) => { if (!term.trim()) return; const next = [term, ...recent.filter((r) => r !== term)].slice(0, 5); setRecent(next); localStorage.setItem("royson-recent-searches", JSON.stringify(next)); };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] overflow-y-auto bg-white" role="dialog" aria-label="Search">
          <div className="mx-auto max-w-3xl px-5 py-6 md:py-12">
            <div className="flex items-center gap-3 border-b-2 border-charcoal pb-3">
              <Search size={24} />
              <label className="sr-only" htmlFor="site-search">Search products</label>
              <input id="site-search" ref={inputRef} value={q} onChange={(e) => run(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits[cursor]) saveRecent(q); }}
                placeholder="Search suits, shirts, chinos…" className="min-w-0 flex-1 text-xl outline-none placeholder:text-neutral-400 md:text-3xl" />
              {loading && <Loader2 className="animate-spin" size={20} />}
              <button onClick={onClose} aria-label="Close search" className="p-2"><X size={24} /></button>
            </div>

            {!q && (
              <>
                {recent.length > 0 && (
                  <div className="mt-8">
                    <h3 className="mb-3 text-[11px] tracking-[0.2em] text-neutral-400">RECENT SEARCHES</h3>
                    <div className="flex flex-wrap gap-2">{recent.map((r) => <button key={r} onClick={() => run(r)} className="flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm"><Clock size={13} />{r}</button>)}</div>
                  </div>
                )}
                <h3 className="mb-3 mt-8 text-[11px] tracking-[0.2em] text-neutral-400">POPULAR CATEGORIES</h3>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} onClick={onClose} className="border border-line px-3 py-1.5 text-sm hover:border-charcoal">{c.label}</Link>)}
                </div>
              </>
            )}
            {error && <p className="mt-10 text-sm text-neutral-500">Search is unavailable right now. Please try again in a moment.</p>}
            {!error && q && !loading && hits.length === 0 && <p className="mt-10 text-sm text-neutral-500">No results for “{q}”. Try “suit”, “shirt” or “chino”.</p>}
            <ul className="mt-6 divide-y divide-line" role="listbox" aria-label="Search results">
              {hits.map((h, i) => (
                <li key={h.handle}>
                  <Link href={`/products/${h.handle}`} onClick={() => { saveRecent(q); onClose(); }} onMouseEnter={() => setCursor(i)}
                    className={`flex items-center gap-4 py-3 ${i === cursor ? "bg-ivory" : ""}`} role="option" aria-selected={i === cursor}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={h.image} alt="" className="h-16 w-12 object-cover" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm">{h.title}</span><span className="block text-xs capitalize text-neutral-500">{h.category.replaceAll("-", " ")}</span></span>
                    <span className="text-sm">{inr(h.price)}</span>
                    <ArrowRight size={16} className="text-neutral-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
