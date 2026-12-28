// Silent session renewal: redirects to Shopify's authorization endpoint with
// prompt=none. If the customer's Shopify Customer Accounts browser session is
// still active, Shopify returns a fresh code without showing a login screen;
// otherwise the callback sends them to sign in with an expiry message.
import { NextResponse } from "next/server";
import {
  getCustomerAuthConfig,
  sanitizeReturnTo,
  type CustomerAuthConfig,
} from "@/lib/auth/config";
import { createAuthorizationRequest, OAuthError } from "@/lib/auth/oauth";
import { applyOAuthTransactionCookie } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NO_STORE = "private, no-store, max-age=0";

function errorRedirect(
  cfg: CustomerAuthConfig,
  error: string,
  returnTo: string,
): NextResponse {
  const target = new URL("/account", cfg.siteOrigin);
  target.searchParams.set("error", error);
  if (returnTo && returnTo !== "/account") {
    target.searchParams.set("next", returnTo);
  }
  const res = NextResponse.redirect(target, 303);
  res.headers.set("Cache-Control", NO_STORE);
  return res;
}

export async function GET(req: Request) {
  const cfg = getCustomerAuthConfig();
  const url = new URL(req.url);
  const returnTo = sanitizeReturnTo(url.searchParams.get("next"));

  if (!cfg.configured) {
    return errorRedirect(cfg, "auth_unavailable", returnTo);
  }

  try {
    const { url: authorizationUrl, transaction } =
      await createAuthorizationRequest({ returnTo, prompt: "none" });
    const res = NextResponse.redirect(authorizationUrl, 302);
    res.headers.set("Cache-Control", NO_STORE);
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Referrer-Policy", "no-referrer");
    applyOAuthTransactionCookie(res, transaction, cfg);
    return res;
  } catch (err) {
    if (err instanceof OAuthError) {
      return errorRedirect(
        cfg,
        err.code === "not_configured" || err.code === "discovery_failed"
          ? "auth_unavailable"
          : "session_expired",
        returnTo,
      );
    }
    return errorRedirect(cfg, "session_expired", returnTo);
  }
}
