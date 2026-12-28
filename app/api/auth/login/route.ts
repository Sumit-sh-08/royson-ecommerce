// Starts the Shopify Customer Account API OAuth 2.0 + PKCE authorization
// flow. All credential entry (email one-time code, Google, account creation)
// happens on Shopify's hosted sign-in page — never on this server.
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

function sanitizeLoginHint(
  raw: string | null,
): string | undefined {
  if (!raw) return undefined;
  const email = raw.trim().toLowerCase();
  if (email.length > 254) return undefined;
  // Prefill hint only; Shopify performs the authoritative email validation.
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) return undefined;
  return email;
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
      await createAuthorizationRequest({
        returnTo,
        loginHint: sanitizeLoginHint(
          url.searchParams.get("login_hint") ||
            url.searchParams.get("email"),
        ),
      });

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
          : "auth_failed",
        returnTo,
      );
    }
    return errorRedirect(cfg, "auth_failed", returnTo);
  }
}
