import { NextResponse } from "next/server";
import { shopifyConfigured } from "@/lib/shopify/client";
import {
  createCart,
  addLines,
  updateLines,
  removeLines,
  applyDiscount,
  fetchCart,
  updateBuyerIdentity,
  mapCart,
  ShopifyCartError,
  type CartBuyerIdentityUpdateResult,
} from "@/lib/shopify/cart";
import { getCustomerAuthConfig } from "@/lib/auth/config";
import {
  isAccessTokenExpiring,
  readSessionFromRequest,
} from "@/lib/auth/session";
import { getClientIp } from "@/lib/http/ip";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" } as const;

function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

function safeCheckoutUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Ask Shopify checkout to attempt silent customer sign-in. */
function withSilentSso(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    if (!url.searchParams.has("sso")) url.searchParams.set("sso", "silent");
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

type GCartEnvelope = {
  cartLinesAdd?: { cart: never } | null;
  cartCreate?: { cart: never } | null;
};

/** Validate client-supplied cart lines before they reach Shopify. */
function validLines(value: unknown): { merchandiseId: string; quantity: number }[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const lines: { merchandiseId: string; quantity: number }[] = [];
  for (const l of value as Record<string, unknown>[]) {
    if (!l || typeof l !== "object") return null;
    const merchandiseId = l.merchandiseId;
    const quantity = typeof l.quantity === "number" ? l.quantity : 1;
    if (typeof merchandiseId !== "string" || !merchandiseId.startsWith("gid://shopify/ProductVariant/")) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return null;
    lines.push({ merchandiseId, quantity });
  }
  return lines;
}

export async function POST(req: Request) {
  if (!shopifyConfigured) {
    return json(
      { error: "shopify_not_configured", message: "Online ordering is unavailable right now. Please contact us or try again later." },
      503,
    );
  }

  const parsed: unknown = await req.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return json({ error: "invalid_request" }, 400);
  }
  const b = parsed as Record<string, unknown>;

  try {
    switch (b.action) {
      case "add": {
        const lines = validLines(b.lines);
        if (!lines) return json({ error: "invalid_request", message: "Please choose a valid size, colour and quantity." }, 400);
        const cart = typeof b.cartId === "string" && b.cartId
          ? await addLines(b.cartId, lines)
          : await createCart(lines);
        const env = cart as GCartEnvelope;
        return json(mapCart(env.cartLinesAdd?.cart || env.cartCreate!.cart));
      }
      case "update": {
        if (typeof b.cartId !== "string" || !Array.isArray(b.lines)) {
          return json({ error: "invalid_request" }, 400);
        }
        const cart = await updateLines(b.cartId, b.lines);
        return json(mapCart(cart.cartLinesUpdate.cart));
      }
      case "remove": {
        if (typeof b.cartId !== "string" || !Array.isArray(b.lineIds)) {
          return json({ error: "invalid_request" }, 400);
        }
        const cart = await removeLines(b.cartId, b.lineIds);
        return json(mapCart(cart.cartLinesRemove.cart));
      }
      case "discount": {
        if (typeof b.cartId !== "string") {
          return json({ error: "invalid_request" }, 400);
        }
        const code = typeof b.code === "string" ? b.code : "";
        const cart = await applyDiscount(b.cartId, code);
        return json(mapCart(cart.cartDiscountCodesUpdate.cart));
      }
      case "fetch": {
        // Empty cartId = connectivity probe (StoreProvider): 200 here and
        // 503 above when Shopify is not configured distinguish the two.
        if (typeof b.cartId !== "string" || !b.cartId) {
          return json({ id: null, checkoutUrl: null, lines: [] });
        }
        const r = await fetchCart(b.cartId);
        return json(mapCart(r.cart));
      }
      case "checkout": {
        if (typeof b.cartId !== "string" || !b.cartId) {
          return json({ error: "cart_not_found" }, 404);
        }
        const fetched = await fetchCart(b.cartId);
        const baseUrl = safeCheckoutUrl(fetched.cart?.checkoutUrl);
        if (!baseUrl) return json({ error: "cart_not_found" }, 404);

        let checkoutUrl = baseUrl;
        const session = readSessionFromRequest(req);
        const authCfg = getCustomerAuthConfig();
        if (
          session &&
          authCfg.configured &&
          !isAccessTokenExpiring(session, 0)
        ) {
          try {
            const updated: CartBuyerIdentityUpdateResult =
              await updateBuyerIdentity(
                b.cartId,
                session.accessToken,
                getClientIp(req),
              );
            const result = updated.cartBuyerIdentityUpdate;
            const userErrors = result?.userErrors ?? [];
            const updatedUrl = safeCheckoutUrl(result?.cart?.checkoutUrl);
            // The access token stays server-side; only the hosted checkout URL
            // is returned. If buyer identity can't be applied, fall back to
            // the guest checkout URL with silent SSO hint.
            checkoutUrl =
              updatedUrl && userErrors.length === 0
                ? updatedUrl
                : withSilentSso(baseUrl);
          } catch {
            checkoutUrl = withSilentSso(baseUrl);
          }
        }
        return json({ checkoutUrl });
      }
      default:
        return json({ error: "unknown_action" }, 400);
    }
  } catch (err) {
    if (err instanceof ShopifyCartError) {
      // Shopify userError messages are customer-safe (e.g. sold out).
      return json(
        { error: "cart_rejected", message: err.message, userErrors: err.userErrors.map((e) => e.message) },
        422,
      );
    }
    // Never leak upstream error details or tokens to the browser.
    console.error("[api/cart] Shopify cart request failed:", err instanceof Error ? err.message : err);
    return json(
      {
        error: "cart_unavailable",
        message: "We couldn't update your bag right now. Please try again.",
      },
      502,
    );
  }
}
