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

export async function POST(req: Request) {
  if (!shopifyConfigured) return json({ error: "demo" }, 409);

  const parsed: unknown = await req.json().catch(() => null);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return json({ error: "invalid_request" }, 400);
  }
  const b = parsed as Record<string, unknown>;

  try {
    switch (b.action) {
      case "add": {
        const cart = typeof b.cartId === "string" && b.cartId
          ? await addLines(
              b.cartId,
              Array.isArray(b.lines) ? b.lines : [],
            )
          : await createCart(Array.isArray(b.lines) ? b.lines : []);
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
        if (typeof b.cartId !== "string" || !b.cartId) {
          return json({ error: "invalid_request" }, 400);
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
  } catch {
    // Never leak upstream error details or tokens to the browser.
    return json(
      {
        error: "cart_unavailable",
        message: "We couldn't update your bag right now. Please try again.",
      },
      500,
    );
  }
}
