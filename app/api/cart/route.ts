import { NextResponse } from "next/server";
import { shopifyConfigured } from "@/lib/shopify/client";
import { createCart, addLines, updateLines, removeLines, applyDiscount, fetchCart, mapCart } from "@/lib/shopify/cart";

export async function POST(req: Request) {
  if (!shopifyConfigured) return NextResponse.json({ error: "demo" }, { status: 409 });
  const b = await req.json().catch(() => ({}));
  try {
    let cart;
    switch (b.action) {
      case "add": cart = b.cartId ? await addLines(b.cartId, b.lines) : await createCart(b.lines); return NextResponse.json(mapCart((cart as { cartLinesAdd?: { cart: never }; cartCreate?: { cart: never } }).cartLinesAdd?.cart || (cart as { cartCreate?: { cart: never } }).cartCreate!.cart));
      case "update": cart = await updateLines(b.cartId, b.lines); return NextResponse.json(mapCart(cart.cartLinesUpdate.cart));
      case "remove": cart = await removeLines(b.cartId, b.lineIds); return NextResponse.json(mapCart(cart.cartLinesRemove.cart));
      case "discount": cart = await applyDiscount(b.cartId, b.code); return NextResponse.json(mapCart(cart.cartDiscountCodesUpdate.cart));
      case "fetch": { const r = await fetchCart(b.cartId); return NextResponse.json(mapCart(r.cart)); }
      default: return NextResponse.json({ error: "unknown action" }, { status: 400 });
    }
  } catch (e) { return NextResponse.json({ error: String(e) }, { status: 500 }); }
}
