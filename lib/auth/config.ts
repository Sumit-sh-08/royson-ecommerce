// Server-side configuration for Shopify Customer Account API (OAuth 2.0),
// encrypted customer sessions, and cookie names. Secrets are read from the
// server environment only and are never returned to browser components.
//
// NOTE: this module is imported by `proxy.ts` (which runs before rendering),
// so it intentionally avoids the `server-only` marker. It must never be
// imported from a Client Component.

const DEFAULT_SCOPE = "openid email customer-account-api:full";
const DEFAULT_SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days
const MAX_SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 90;
const DEFAULT_LOCALE = "en";

export const COOKIE_NAMES = {
  session: "royson_session",
  oauth: "royson_oauth",
  csrf: "royson_csrf",
} as const;

/** Session cookies are split across these names when the sealed payload is large. */
export const SESSION_COOKIE_NAMES = [
  COOKIE_NAMES.session,
  `${COOKIE_NAMES.session}_1`,
  `${COOKIE_NAMES.session}_2`,
  `${COOKIE_NAMES.session}_3`,
] as const;

export const OAUTH_COOKIE_PATH = "/api/auth";
export const USER_AGENT = "ROYSON-Storefront/1.0";

function env(name: string): string {
  return (process.env[name] || "").trim();
}

export function getStoreDomain(): string {
  return env("SHOPIFY_STORE_DOMAIN")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

export function getSiteOrigin(): string {
  const raw = env("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3000";
  }
}

/** Session encryption requires a high-entropy secret of at least 32 chars. */
export function getSessionSecret(): string | null {
  const secret = env("CUSTOMER_SESSION_SECRET");
  return secret.length >= 32 ? secret : null;
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export type CustomerAuthConfig = {
  configured: boolean;
  /** Human-safe list of missing / invalid settings (never contains secret values). */
  missing: string[];
  clientId: string;
  clientSecret: string;
  hasClientSecret: boolean;
  storeDomain: string;
  sessionSecret: string | null;
  siteOrigin: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
  scope: string;
  locale: string;
  regionCountry: string | null;
  sessionMaxAgeSec: number;
};

export function getCustomerAuthConfig(): CustomerAuthConfig {
  const clientId = env("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID");
  const clientSecret = env("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET");
  const storeDomain = getStoreDomain();
  const sessionSecret = getSessionSecret();
  const siteOrigin = getSiteOrigin();
  const redirectUri =
    env("SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI") ||
    `${siteOrigin}/api/auth/callback`;
  const postLogoutRedirectUri =
    env("SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI") ||
    `${siteOrigin}/account?logged_out=1`;
  const scope = env("SHOPIFY_CUSTOMER_ACCOUNT_SCOPE") || DEFAULT_SCOPE;
  const locale = env("SHOPIFY_CUSTOMER_ACCOUNT_LOCALE") || DEFAULT_LOCALE;
  const regionRaw = env("SHOPIFY_CUSTOMER_ACCOUNT_REGION_COUNTRY").toUpperCase();
  const regionCountry = /^[A-Z]{2}$/.test(regionRaw) ? regionRaw : null;

  const maxAgeRaw = Number.parseInt(env("CUSTOMER_SESSION_MAX_AGE_SECONDS"), 10);
  const sessionMaxAgeSec =
    Number.isFinite(maxAgeRaw) &&
    maxAgeRaw >= 300 &&
    maxAgeRaw <= MAX_SESSION_MAX_AGE_SEC
      ? maxAgeRaw
      : DEFAULT_SESSION_MAX_AGE_SEC;

  const missing: string[] = [];
  if (!storeDomain) missing.push("SHOPIFY_STORE_DOMAIN");
  if (!clientId) missing.push("SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID");
  if (!sessionSecret) missing.push("CUSTOMER_SESSION_SECRET");
  if (!isValidHttpUrl(redirectUri) || !isValidHttpUrl(siteOrigin))
    missing.push("NEXT_PUBLIC_SITE_URL / SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI");
  // Production traffic must run on HTTPS: Shopify OAuth callbacks cannot be
  // plain HTTP, and cookies are marked Secure on HTTPS origins.
  if (isProduction()) {
    if (!siteOrigin.startsWith("https://"))
      missing.push("NEXT_PUBLIC_SITE_URL (https required in production)");
    if (!redirectUri.startsWith("https://"))
      missing.push("SHOPIFY_CUSTOMER_ACCOUNT_REDIRECT_URI (https required in production)");
    if (!postLogoutRedirectUri.startsWith("https://"))
      missing.push("SHOPIFY_CUSTOMER_ACCOUNT_POST_LOGOUT_REDIRECT_URI (https required in production)");
  }

  return {
    configured: missing.length === 0,
    missing,
    clientId,
    clientSecret,
    hasClientSecret: Boolean(clientSecret),
    storeDomain,
    sessionSecret,
    siteOrigin,
    redirectUri,
    postLogoutRedirectUri,
    scope,
    locale,
    regionCountry,
    sessionMaxAgeSec,
  };
}

export function isCustomerAuthConfigured(): boolean {
  return getCustomerAuthConfig().configured;
}

/** Secure cookies whenever the public site origin is HTTPS (production). */
export function secureCookiesEnabled(
  cfg: CustomerAuthConfig = getCustomerAuthConfig(),
): boolean {
  return cfg.siteOrigin.startsWith("https://");
}

/**
 * Validate a post-login redirect target. Only known same-site account paths
 * are allowed to prevent open redirects.
 */
export function sanitizeReturnTo(value: string | null | undefined): string {
  if (!value) return "/account";
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return "/account";
  }
  if (!decoded.startsWith("/") || decoded.startsWith("//")) return "/account";
  if (/[\r\n\\]/.test(decoded)) return "/account";
  if (/^\/account\/orders\/\d{1,20}$/.test(decoded)) return decoded;
  if (/^\/account\/(orders|tracking|profile|addresses)$/.test(decoded))
    return decoded;
  if (decoded === "/account" || decoded.startsWith("/account?")) {
    // Avoid nesting error/next params indefinitely.
    return "/account";
  }
  return "/account";
}
