// Next.js 16 Proxy (formerly middleware). Runs on Node.js before rendering.
// Responsibilities:
//  1. Seed the HttpOnly double-submit CSRF cookie for page requests.
//  2. Proactively refresh near-expiry Customer Account API sessions on
//     protected account routes and cart checkout, forwarding refreshed cookies
//     to the upstream render so Server Components see them in the same request.
// No secrets or tokens are ever logged or exposed to the browser.
import { NextResponse, type NextRequest } from "next/server";
import {
  COOKIE_NAMES,
  getCustomerAuthConfig,
  sanitizeReturnTo,
  type CustomerAuthConfig,
} from "@/lib/auth/config";
import {
  buildSessionCookieEntries,
  isAccessTokenExpiring,
  isValidCsrfToken,
  newCsrfToken,
  parseCookieHeader,
  readSessionFromRequest,
  refreshSession,
  replaceSessionCookiesInHeader,
  type CookieEntry,
} from "@/lib/auth/session";

function isAccountPage(pathname: string): boolean {
  return pathname === "/account" || pathname.startsWith("/account/");
}

function isAccountApi(pathname: string): boolean {
  return pathname.startsWith("/api/account");
}

function shouldRefresh(pathname: string): boolean {
  return (
    isAccountPage(pathname) ||
    isAccountApi(pathname) ||
    pathname === "/api/cart"
  );
}

function replaceCookieInHeader(
  headers: Headers,
  name: string,
  value: string | null,
): void {
  const kept: string[] = [];
  for (const part of (headers.get("cookie") || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() !== name) kept.push(part.trim());
  }
  if (value) kept.push(`${name}=${value}`);
  const next = kept.join("; ");
  if (next) headers.set("cookie", next);
  else headers.delete("cookie");
}

function applyCookieEntries(
  res: NextResponse,
  entries: CookieEntry[],
): void {
  for (const entry of entries) {
    res.cookies.set(entry.name, entry.value, entry.options);
  }
}

function redirectTo(
  cfg: CustomerAuthConfig,
  path: string,
  csrfToken: string | null,
  sessionEntries: CookieEntry[] | null,
): NextResponse {
  const res = NextResponse.redirect(new URL(path, cfg.siteOrigin), 303);
  res.headers.set("Cache-Control", "private, no-store, max-age=0");
  if (sessionEntries) applyCookieEntries(res, sessionEntries);
  if (csrfToken) {
    res.cookies.set(COOKIE_NAMES.csrf, csrfToken, {
      httpOnly: true,
      secure: cfg.siteOrigin.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: cfg.sessionMaxAgeSec,
    });
  }
  return res;
}

export async function proxy(req: NextRequest) {
  const cfg = getCustomerAuthConfig();
  const { pathname } = req.nextUrl;
  const requestHeaders = new Headers(req.headers);
  const requestCookies = parseCookieHeader(req.headers.get("cookie"));

  // --- CSRF cookie seeding (page requests only) ---------------------------
  let seededCsrf: string | null = null;
  const isPageRequest = !pathname.startsWith("/api/");
  if (isPageRequest && (req.method === "GET" || req.method === "HEAD")) {
    const existing = requestCookies.get(COOKIE_NAMES.csrf);
    if (!isValidCsrfToken(existing)) {
      seededCsrf = newCsrfToken();
      replaceCookieInHeader(requestHeaders, COOKIE_NAMES.csrf, seededCsrf);
    }
  }

  // --- Session refresh / cleanup -----------------------------------------
  let sessionEntries: CookieEntry[] | null = null;
  let refreshFailedOnPage = false;

  if (shouldRefresh(pathname) && cfg.configured && cfg.sessionSecret) {
    const session = readSessionFromRequest(req);
    const hasSessionCookie = requestCookies.has(COOKIE_NAMES.session);

    if (!session) {
      if (hasSessionCookie) {
        // Corrupt, tampered or hard-expired cookie: remove it.
        sessionEntries = buildSessionCookieEntries(null, cfg);
        requestHeaders.set(
          "cookie",
          replaceSessionCookiesInHeader(
            requestHeaders.get("cookie"),
            sessionEntries,
          ),
        );
      }
    } else if (isAccessTokenExpiring(session, 30)) {
      if (session.refreshToken) {
        const refreshed = await refreshSession(session);
        if (refreshed) {
          sessionEntries = buildSessionCookieEntries(refreshed, cfg);
          requestHeaders.set(
            "cookie",
            replaceSessionCookiesInHeader(
              requestHeaders.get("cookie"),
              sessionEntries,
            ),
          );
        } else if (isAccessTokenExpiring(session, 0)) {
          // Truly expired and refresh failed: clear local session.
          sessionEntries = buildSessionCookieEntries(null, cfg);
          requestHeaders.set(
            "cookie",
            replaceSessionCookiesInHeader(
              requestHeaders.get("cookie"),
              sessionEntries,
            ),
          );
          refreshFailedOnPage = isAccountPage(pathname);
        }
        // If the token has not actually expired yet, keep it for this
        // request and try refreshing again on the next navigation.
      }
      // Without a refresh token the page calls /api/auth/renew (prompt=none)
      // and API routes respond with 401 session_expired.
    }
  }

  if (refreshFailedOnPage) {
    const nextPath = sanitizeReturnTo(pathname);
    const target =
      nextPath === "/account"
        ? "/account?error=session_expired"
        : `/account?error=session_expired&next=${encodeURIComponent(nextPath)}`;
    return redirectTo(cfg, target, seededCsrf, sessionEntries);
  }

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  if (seededCsrf) {
    res.cookies.set(COOKIE_NAMES.csrf, seededCsrf, {
      httpOnly: true,
      secure: cfg.siteOrigin.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: cfg.sessionMaxAgeSec,
    });
  }
  if (sessionEntries) applyCookieEntries(res, sessionEntries);
  return res;
}

export const config = {
  matcher: [
    // Run on app pages and API routes; skip Next internals and static files.
    "/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|map|txt|xml|webmanifest|woff|woff2|ttf)$).*)",
  ],
};
