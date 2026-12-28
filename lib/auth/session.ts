// Encrypted, HttpOnly cookie sessions for Shopify Customer Accounts.
// Tokens never touch localStorage or browser JavaScript; the sealed payload is
// split across a few cookies when needed to stay under the 4 KB cookie limit.
//
// Imported by `proxy.ts`, so this module avoids `server-only` and next/headers
// (router/server-component helpers live in `lib/auth/server-session.ts`).
import {
  COOKIE_NAMES,
  getCustomerAuthConfig,
  OAUTH_COOKIE_PATH,
  SESSION_COOKIE_NAMES,
  secureCookiesEnabled,
  type CustomerAuthConfig,
} from "./config";
import { openJson, randomToken, safeEqual, sealJson } from "./crypto";
import { refreshAccessToken, type OAuthTransaction, type TokenSet } from "./oauth";

export type SessionData = {
  v: 1;
  accessToken: string;
  refreshToken?: string;
  idToken: string;
  /** Epoch seconds at which the access token expires. */
  expiresAt: number;
  /** Epoch milliseconds when the browser session was first created. */
  createdAt: number;
  /** OIDC subject (opaque Shopify customer identifier). */
  sub?: string;
};

const SESSION_CHUNK_SIZE = 3700;
const MAX_CHUNKS = SESSION_COOKIE_NAMES.length;
const OAUTH_MAX_AGE_SEC = 10 * 60;
const CSRF_REGEX = /^[A-Za-z0-9_-]{40,64}$/;

export type ResponseCookieWriter = {
  cookies: {
    set: (
      name: string,
      value: string,
      options: {
        httpOnly?: boolean;
        secure?: boolean;
        sameSite?: "lax" | "strict" | "none";
        path?: string;
        maxAge?: number;
      },
    ) => unknown;
  };
};

export function parseCookieHeader(header: string | null): Map<string, string> {
  const out = new Map<string, string>();
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!name) continue;
    out.set(name, value);
  }
  return out;
}

function isSessionShape(value: unknown): value is SessionData {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.v === 1 &&
    typeof v.accessToken === "string" &&
    v.accessToken.length > 0 &&
    v.accessToken.length <= 20000 &&
    typeof v.idToken === "string" &&
    v.idToken.length > 0 &&
    v.idToken.length <= 20000 &&
    (v.refreshToken === undefined ||
      (typeof v.refreshToken === "string" &&
        v.refreshToken.length <= 10000)) &&
    typeof v.expiresAt === "number" &&
    Number.isFinite(v.expiresAt) &&
    typeof v.createdAt === "number" &&
    Number.isFinite(v.createdAt) &&
    (v.sub === undefined || typeof v.sub === "string")
  );
}

export function readSessionFromCookies(
  getCookie: (name: string) => string | undefined,
): SessionData | null {
  const cfg = getCustomerAuthConfig();
  if (!cfg.sessionSecret) return null;

  const first = getCookie(SESSION_COOKIE_NAMES[0]);
  if (!first) return null;
  let sealed = first;
  for (let i = 1; i < MAX_CHUNKS; i++) {
    const chunk = getCookie(SESSION_COOKIE_NAMES[i]);
    if (!chunk) break;
    sealed += chunk;
  }

  const data = openJson<unknown>(sealed, "session", cfg.sessionSecret);
  if (!isSessionShape(data)) return null;
  if (isSessionHardExpired(data, cfg)) return null;
  return data;
}

export function readSessionFromCookieMap(
  cookies: Map<string, string>,
): SessionData | null {
  return readSessionFromCookies((name) => cookies.get(name));
}

export function readSessionFromRequest(req: Request): SessionData | null {
  return readSessionFromCookieMap(parseCookieHeader(req.headers.get("cookie")));
}

export function isSessionHardExpired(
  session: SessionData,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): boolean {
  const now = Date.now();
  if (session.createdAt > now + 60_000) return true;
  return now > session.createdAt + cfg.sessionMaxAgeSec * 1000;
}

export function isAccessTokenExpiring(
  session: SessionData,
  skewSec = 30,
): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  return session.expiresAt <= nowSec + skewSec;
}

export function sessionFromTokens(tokens: TokenSet, sub?: string): SessionData {
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    v: 1,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    idToken: tokens.idToken,
    expiresAt: nowSec + tokens.expiresInSec,
    createdAt: Date.now(),
    ...(sub ? { sub } : {}),
  };
}

/**
 * Refresh the access token server-side. Returns null on any failure so
 * callers can clear the session; never throws or logs token material.
 */
export async function refreshSession(
  session: SessionData,
): Promise<SessionData | null> {
  if (!session.refreshToken) return null;
  try {
    const tokens = await refreshAccessToken(session.refreshToken, session.idToken);
    // Never allow a refresh response to switch the session to a different
    // customer than the one originally authenticated.
    if (tokens.sub && session.sub && tokens.sub !== session.sub) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      ...session,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken || session.refreshToken,
      idToken: tokens.idToken,
      expiresAt: nowSec + tokens.expiresInSec,
    };
  } catch {
    return null;
  }
}

function chunk(value: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += size) {
    chunks.push(value.slice(i, i + size));
  }
  return chunks.length ? chunks : [""];
}

function remainingSessionMaxAgeSec(session: SessionData, cfg: CustomerAuthConfig): number {
  const remainingMs = session.createdAt + cfg.sessionMaxAgeSec * 1000 - Date.now();
  return Math.max(0, Math.floor(remainingMs / 1000));
}

export type CookieEntry = {
  name: string;
  value: string;
  options: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
  };
};

/**
 * Build every Set-Cookie entry needed to persist (or clear) a session. Always
 * returns an entry for every chunk slot so stale trailing chunks are removed.
 */
export function buildSessionCookieEntries(
  session: SessionData | null,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): CookieEntry[] {
  const secure = secureCookiesEnabled(cfg);
  const baseOptions = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };

  let values: string[] = [];
  let maxAge = 0;
  if (session && cfg.sessionSecret) {
    maxAge = remainingSessionMaxAgeSec(session, cfg);
    if (maxAge > 0) {
      const sealed = sealJson(session, "session", cfg.sessionSecret);
      const chunks = chunk(sealed, SESSION_CHUNK_SIZE);
      if (chunks.length > MAX_CHUNKS) {
        throw new Error("session_cookie_too_large");
      }
      values = chunks;
    }
  }

  return SESSION_COOKIE_NAMES.map((name, index) => {
    const value = values[index];
    if (value) {
      return { name, value, options: { ...baseOptions, maxAge } };
    }
    return { name, value: "", options: { ...baseOptions, maxAge: 0 } };
  });
}

export function clearSessionCookies(
  res: ResponseCookieWriter,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  for (const entry of buildSessionCookieEntries(null, cfg)) {
    res.cookies.set(entry.name, entry.value, entry.options);
  }
}

export function applySessionCookies(
  res: ResponseCookieWriter,
  session: SessionData | null,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  for (const entry of buildSessionCookieEntries(session, cfg)) {
    res.cookies.set(entry.name, entry.value, entry.options);
  }
}

/** Replace session cookies in a request Cookie header (used by proxy forwarding). */
export function replaceSessionCookiesInHeader(
  cookieHeader: string | null,
  entries: CookieEntry[],
): string {
  const names = new Set(entries.map((e) => e.name));
  const kept: string[] = [];
  for (const part of (cookieHeader || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    if (!names.has(name)) kept.push(part.trim());
    // names in entries (even cleared ones) are dropped; re-added below if set
  }
  for (const entry of entries) {
    if (entry.value) kept.push(`${entry.name}=${entry.value}`);
  }
  return kept.join("; ");
}

// ---------------------------------------------------------------------------
// Short-lived OAuth transaction cookie (state / nonce / PKCE verifier)
// ---------------------------------------------------------------------------

export function applyOAuthTransactionCookie(
  res: ResponseCookieWriter,
  transaction: OAuthTransaction,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  if (!cfg.sessionSecret) throw new Error("session_secret_missing");
  const sealed = sealJson(transaction, "oauth", cfg.sessionSecret);
  res.cookies.set(COOKIE_NAMES.oauth, sealed, {
    httpOnly: true,
    secure: secureCookiesEnabled(cfg),
    sameSite: "lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_MAX_AGE_SEC,
  });
}

export function clearOAuthTransactionCookie(
  res: ResponseCookieWriter,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  res.cookies.set(COOKIE_NAMES.oauth, "", {
    httpOnly: true,
    secure: secureCookiesEnabled(cfg),
    sameSite: "lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: 0,
  });
}

export function readOAuthTransaction(req: Request): OAuthTransaction | null {
  const cfg = getCustomerAuthConfig();
  if (!cfg.sessionSecret) return null;
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const raw = cookies.get(COOKIE_NAMES.oauth);
  if (!raw) return null;
  const data = openJson<OAuthTransaction>(raw, "oauth", cfg.sessionSecret);
  if (!data || typeof data !== "object") return null;
  if (
    typeof data.state !== "string" ||
    typeof data.nonce !== "string" ||
    typeof data.codeVerifier !== "string" ||
    typeof data.createdAt !== "number" ||
    typeof data.returnTo !== "string"
  ) {
    return null;
  }
  if (Date.now() - data.createdAt > OAUTH_MAX_AGE_SEC * 1000) return null;
  if (data.createdAt > Date.now() + 60_000) return null;
  return data;
}

// ---------------------------------------------------------------------------
// CSRF double-submit cookie
// ---------------------------------------------------------------------------

export function newCsrfToken(): string {
  return randomToken(32);
}

export function isValidCsrfToken(value: string | undefined | null): value is string {
  return Boolean(value && CSRF_REGEX.test(value));
}

export function getCsrfTokenFromRequest(req: Request): string | null {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const token = cookies.get(COOKIE_NAMES.csrf);
  return isValidCsrfToken(token) ? token : null;
}

export function applyCsrfCookie(
  res: ResponseCookieWriter,
  token: string,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  res.cookies.set(COOKIE_NAMES.csrf, token, {
    httpOnly: true,
    secure: secureCookiesEnabled(cfg),
    sameSite: "lax",
    path: "/",
    maxAge: cfg.sessionMaxAgeSec,
  });
}

export function clearCsrfCookie(
  res: ResponseCookieWriter,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): void {
  res.cookies.set(COOKIE_NAMES.csrf, "", {
    httpOnly: true,
    secure: secureCookiesEnabled(cfg),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function isSameOriginRequest(
  req: Request,
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): boolean {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin === cfg.siteOrigin;
    } catch {
      return false;
    }
  }
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === cfg.siteOrigin;
    } catch {
      return false;
    }
  }
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }
  return true;
}

/** Verify CSRF cookie + submitted token + same-origin request. */
export function verifyCsrfRequest(
  req: Request,
  providedToken?: string | null,
): boolean {
  if (!isSameOriginRequest(req)) return false;
  const cookieToken = getCsrfTokenFromRequest(req);
  const token = providedToken || req.headers.get("x-csrf-token");
  if (!cookieToken || !token) return false;
  return safeEqual(cookieToken, token);
}
