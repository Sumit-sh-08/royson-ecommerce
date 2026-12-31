import { NextResponse } from "next/server";
import { searchProductsStrict, ShopifyNotConfiguredError } from "@/lib/commerce";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") || "";
  try {
    const results = await searchProductsStrict(q);
    return NextResponse.json(results.map((p) => ({ handle: p.handle, title: p.title, price: p.price, category: p.category, image: p.images[0]?.url || "" })));
  } catch (err) {
    if (err instanceof ShopifyNotConfiguredError) {
      return NextResponse.json({ error: "shopify_not_configured", message: "Search is unavailable until Shopify is connected." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    console.error("[api/search] Shopify request failed:", err);
    return NextResponse.json({ error: "shopify_unavailable", message: "Search is unavailable right now. Please try again shortly." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
