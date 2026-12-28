// OAuth 2.0 callback for Shopify Customer Accounts. Validates the sealed
// transaction cookie, state, authorization code and ID token (nonce) before
// creating an encrypted, HttpOnly session cookie. Tokens never leave the
// server in plaintext or reach browser JavaScript.
import { NextResponse } from "next/server";
import {
  getCustomerAuthConfig,
  sanitizeReturnTo,
  type CustomerAuthConfig,
} from "@/lib/auth/config";
import { safeEqual } from "@/lib/auth/crypto";
import { exchangeAuthorizationCode, OAuthError } from "@/lib/auth/oauth";
import {
  applyCsrfCookie,
  applySessionCookies,
  clearOAuthTransactionCookie,
  clearSessionCookies,
  getCsrfTokenFromRequest,
  newCsrfToken,
  readOAuthTransaction,
  sessionFromTokens,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NO_STORE = "private, no-store, max-age=0";

function errorRedirect(
  cfg: CustomerAuthConfig,
  error: string,
  returnTo: string,
  options: { clearSession?: boolean } = {},
): NextResponse {
  const target = new URL("/account", cfg.siteOrigin);
  target.searchParams.set("error", error);
  if (returnTo && returnTo !== "/account") {
    target.searchParams.set("next", returnTo);
  }
  const res = NextResponse.redirect(target, 303);
  res.headers.set("Cache-Control", NO_STORE);
  clearOAuthTransactionCookie(res, cfg);
  if (options.clearSession) clearSessionCookies(res, cfg);
  return res;
}

export async function GET(req: Request) {
  const cfg = getCustomerAuthConfig();
  const url = new URL(req.url);
  const params = url.searchParams;
  const transaction = readOAuthTransaction(req);

  if (!transaction) {
    return errorRedirect(cfg, "auth_expired", "/account");
  }

  const returnTo = sanitizeReturnTo(transaction.returnTo);
  const state = params.get("state");
  if (!state || state.length > 512 || !safeEqual(state, transaction.state)) {
    return errorRedirect(cfg, "invalid_state", returnTo);
  }

  // Provider-reported errors (e.g. user cancelled, or prompt=none had no
  // active Shopify session).
  const providerError = params.get("error");
  if (providerError) {
    if (
      providerError === "login_required" ||
      providerError === "interaction_required" ||
      providerError === "consent_required"
    ) {
      return errorRedirect(
        cfg,
        transaction.prompt === "none" ? "session_expired" : "auth_required",
        returnTo,
        { clearSession: transaction.prompt === "none" },
      );
    }
    if (providerError === "access_denied") {
      return errorRedirect(cfg, "access_denied", returnTo);
    }
    return errorRedirect(cfg, "auth_failed", returnTo);
  }

  const code = params.get("code");
  if (
    !code ||
    code.length > 2048 ||
    /[\s\u0000-\u001F\u007F]/.test(code)
  ) {
    return errorRedirect(cfg, "invalid_callback", returnTo);
  }

  try {
    const tokens = await exchangeAuthorizationCode({
      code,
      codeVerifier: transaction.codeVerifier,
      nonce: transaction.nonce,
    });
    const session = sessionFromTokens(tokens, tokens.sub);

    const res = NextResponse.redirect(
      new URL(returnTo, cfg.siteOrigin),
      303,
    );
    res.headers.set("Cache-Control", NO_STORE);
    clearOAuthTransactionCookie(res, cfg);
    applySessionCookies(res, session, cfg);

    // Keep / seed the double-submit CSRF token for authenticated forms.
    const existingCsrf = getCsrfTokenFromRequest(req);
    applyCsrfCookie(res, existingCsrf || newCsrfToken(), cfg);
    return res;
  } catch (err) {
    if (err instanceof OAuthError) {
      const code =
        err.code === "not_configured" || err.code === "discovery_failed"
          ? "auth_unavailable"
          : "auth_failed";
      return errorRedirect(cfg, code, returnTo);
    }
    return errorRedirect(cfg, "auth_failed", returnTo);
  }
}
