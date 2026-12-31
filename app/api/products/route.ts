// Full catalogue for client-side pages (wishlist). Real Shopify products
// only. Failures are reported honestly (503 not configured / 502 upstream)
// instead of a misleading 200 [], and error responses are never cached —
// the underlying Shopify fetch still revalidates every 60s.
import { NextResponse } from "next/server";
import { getProductsStrict, ShopifyNotConfiguredError, ShopifyRequestError } from "@/lib/commerce";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const products = await getProductsStrict();
    return NextResponse.json(products, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (err) {
    if (err instanceof ShopifyNotConfiguredError) {
      return NextResponse.json(
        {
          error: "shopify_not_configured",
          message: "The Shopify catalogue is not configured yet. Add the SHOPIFY_* environment variables (see SHOPIFY_SETUP.md) and redeploy.",
          missing: err.missing,
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (err instanceof ShopifyRequestError) {
      console.error("[api/products] Shopify request failed:", err.message);
      return NextResponse.json(
        { error: "shopify_unavailable", message: "We couldn't load products from Shopify right now. Please try again shortly." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[api/products] Unexpected error:", err);
    return NextResponse.json(
      { error: "shopify_unavailable", message: "We couldn't load products right now. Please try again shortly." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
