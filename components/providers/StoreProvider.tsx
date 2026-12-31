"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Product, ProductVariant, Cart } from "@/types/commerce";

type Ctx = {
  cart: Cart; cartOpen: boolean; setCartOpen: (v: boolean) => void;
  addToCart: (p: Product, v: ProductVariant, qty?: number, buyNow?: boolean) => Promise<void>;
  updateQty: (lineKey: string, qty: number) => void; removeLine: (lineKey: string) => void;
  applyDiscount: (code: string) => void; discount: string;
  wishlist: string[]; toggleWishlist: (id: string) => void;
  live: boolean; checkout: () => Promise<void>;
  checkoutBusy: boolean; checkoutError: string | null;
};
const StoreCtx = createContext<Ctx | null>(null);
export const useStore = () => { const c = useContext(StoreCtx); if (!c) throw new Error("useStore outside provider"); return c; };
const KEY = "royson-cart-v1", WKEY = "royson-wishlist-v1";

type CartApiResponse = { id?: string; checkoutUrl?: string; lines?: Cart["lines"] };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>({ lines: [] });
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [discount, setDiscount] = useState("");
  const [live, setLive] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const loaded = useRef(false);
  const checkoutInFlight = useRef(false);

  useEffect(() => {
    try {
      // Hydrating from localStorage (external system) once on mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      const raw = localStorage.getItem(KEY); if (raw) setCart(JSON.parse(raw));
      const w = localStorage.getItem(WKEY); if (w) setWishlist(JSON.parse(w));
    } catch { /* corrupted storage */ }
    loaded.current = true;
    // Probe live mode once (503 when Shopify is not configured) — also
    // rehydrates a Shopify cart.
    fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "fetch", cartId: "" }) })
      .then(async (r) => {
        if (!r.ok) return;
        setLive(true);
        const saved = localStorage.getItem("royson-shopify-cart");
        if (saved) {
          const res = await fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "fetch", cartId: saved }) });
          if (res.ok) { const c = await res.json(); setCart({ id: c.id, checkoutUrl: c.checkoutUrl, lines: c.lines }); }
        }
      }).catch(() => {});
  }, []);
  useEffect(() => { if (loaded.current) localStorage.setItem(KEY, JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem(WKEY, JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => {
    // Reset checkout state if the customer returns via back/forward cache.
    const onPageShow = () => {
      checkoutInFlight.current = false;
      setCheckoutBusy(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function shopifyCall(body: Record<string, unknown>): Promise<CartApiResponse> {
    const res = await fetch("/api/cart", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => null)) as (CartApiResponse & { message?: string }) | null;
    if (!res.ok) throw new Error(data?.message || "We couldn't update your bag right now. Please try again.");
    const c = data as CartApiResponse;
    if (typeof c.id === "string") localStorage.setItem("royson-shopify-cart", c.id);
    setCart({ id: c.id, checkoutUrl: c.checkoutUrl, lines: Array.isArray(c.lines) ? c.lines : [] });
    return c;
  }

  /** Professional, honest failure — never a fake/demo cart. */
  function cartFailure(err: unknown) {
    setCheckoutError(err instanceof Error && err.message ? err.message : "We couldn't update your bag right now. Please try again.");
    setCartOpen(true);
  }

  async function performCheckout(cartId?: string, fallbackUrl?: string) {
    if (checkoutInFlight.current) return;
    if (!live) {
      setCheckoutError("Online checkout is unavailable right now. Please try again later or contact us for help placing your order.");
      setCartOpen(true);
      return;
    }
    if (!cartId) {
      if (fallbackUrl) { window.location.href = fallbackUrl; return; }
      setCheckoutError("We couldn't open checkout right now. Please refresh the page and try again.");
      setCartOpen(true);
      return;
    }
    checkoutInFlight.current = true;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      // Ask the server to attach the signed-in Shopify customer (if any) to
      // this cart and return the hosted checkout URL. Guests still work.
      const res = await fetch("/api/cart", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checkout", cartId }),
      });
      const data = (await res.json().catch(() => null)) as { checkoutUrl?: unknown } | null;
      const url = data && typeof data.checkoutUrl === "string" && /^https?:\/\//i.test(data.checkoutUrl) ? data.checkoutUrl : null;
      if (res.ok && url) {
        window.location.href = url;
        return;
      }
      setCheckoutError("We couldn't open checkout right now. Please try again in a moment.");
    } catch {
      setCheckoutError("We couldn't open checkout right now. Please check your connection and try again.");
    } finally {
      checkoutInFlight.current = false;
      setCheckoutBusy(false);
    }
  }

  const addToCart: Ctx["addToCart"] = async (p, v, qty = 1, buyNow = false) => {
    void p; // title/image come back from Shopify with the real cart line
    if (!v.available) {
      cartFailure(new Error("This item has just sold out. Please choose another size or colour."));
      return;
    }
    if (!live) {
      cartFailure(new Error("We couldn't add this to your bag because online ordering is unavailable right now. Please try again later."));
      return;
    }
    try {
      const c = await shopifyCall({ action: "add", cartId: cart.id, lines: [{ merchandiseId: v.id, quantity: qty }] });
      if (buyNow) await performCheckout(c.id, c.checkoutUrl);
      else setCartOpen(true);
    } catch (err) {
      cartFailure(err);
    }
  };
  const checkout: Ctx["checkout"] = () => performCheckout(cart.id, cart.checkoutUrl);
  const updateQty = (key: string, qty: number) => {
    const line = cart.lines.find((l) => (l.lineId || l.variantId) === key); if (!line) return;
    if (live && cart.id && line.lineId) {
      // Shopify is authoritative: apply its returned cart, surface failures.
      void shopifyCall({ action: "update", cartId: cart.id, lines: [{ id: line.lineId, quantity: Math.max(0, qty) }] }).catch(cartFailure);
      return;
    }
    // Legacy line restored from older local storage (no Shopify line id):
    // editable locally, but it cannot check out until re-added via Shopify.
    setCart((c) => ({ ...c, lines: c.lines.map((l) => ((l.lineId || l.variantId) === key ? { ...l, qty } : l)).filter((l) => l.qty > 0) }));
  };
  const removeLine = (key: string) => {
    const line = cart.lines.find((l) => (l.lineId || l.variantId) === key); if (!line) return;
    if (live && cart.id && line.lineId) {
      void shopifyCall({ action: "remove", cartId: cart.id, lineIds: [line.lineId] }).catch(cartFailure);
      return;
    }
    setCart((c) => ({ ...c, lines: c.lines.filter((l) => (l.lineId || l.variantId) !== key) }));
  };
  const applyDiscount = async (code: string) => {
    setDiscount(code);
    if (live && cart.id) { try { await shopifyCall({ action: "discount", cartId: cart.id, code }); } catch { /* Shopify is authoritative */ } }
  };
  const toggleWishlist = (id: string) => setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));

  return <StoreCtx.Provider value={{ cart, cartOpen, setCartOpen, addToCart, updateQty, removeLine, applyDiscount, discount, wishlist, toggleWishlist, live, checkout, checkoutBusy, checkoutError }}>{children}</StoreCtx.Provider>;
}
