// Server-side OAuth 2.0 / OpenID Connect helpers for Shopify Customer
// Accounts. Uses authorization code + PKCE (S256), state, nonce, and verifies
// the returned ID token signature (JWKS) and claims before trusting it.
//
// Imported by `proxy.ts` via the session module; do not import in Client
// Components.
import { createPublicKey, verify as cryptoVerify } from "node:crypto";
import {
  getCustomerAuthConfig,
  OAUTH_COOKIE_PATH,
  USER_AGENT,
  type CustomerAuthConfig,
} from "./config";
import { pkceChallenge, randomToken, safeEqual } from "./crypto";
import { getJwks, getOidcDiscovery, type Jwk } from "./discovery";

export type OAuthTransaction = {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  createdAt: number;
  prompt?: "none";
};

export type TokenSet = {
  accessToken: string;
  refreshToken?: string;
  idToken: string;
  expiresInSec: number;
  scope?: string;
  /** OIDC subject of the authenticated customer (from verified ID token). */
  sub?: string;
};

export class OAuthError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "OAuthError";
    this.code = code;
  }
}

export function getOAuthCookiePath(): string {
  return OAUTH_COOKIE_PATH;
}

function assertConfigured(cfg: CustomerAuthConfig): asserts cfg is CustomerAuthConfig & {
  sessionSecret: string;
} {
  if (!cfg.configured || !cfg.sessionSecret) {
    throw new OAuthError("not_configured");
  }
}

/** Build the authorization URL and the transaction data to seal in a cookie. */
export async function createAuthorizationRequest(options: {
  loginHint?: string | null;
  returnTo: string;
  prompt?: "none";
}): Promise<{ url: string; transaction: OAuthTransaction }> {
  const cfg = getCustomerAuthConfig();
  assertConfigured(cfg);
  if (!cfg.clientId) throw new OAuthError("not_configured");

  let oidc;
  try {
    oidc = await getOidcDiscovery(cfg.storeDomain);
  } catch {
    throw new OAuthError("discovery_failed");
  }

  const state = randomToken(32);
  const nonce = randomToken(32);
  const codeVerifier = randomToken(64);
  const codeChallenge = pkceChallenge(codeVerifier);

  const url = new URL(oidc.authorization_endpoint);
  url.searchParams.set("scope", cfg.scope);
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  // PKCE is enabled for every client; public clients strictly require it and
  // confidential clients benefit from the extra binding.
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  if (cfg.locale) url.searchParams.set("locale", cfg.locale);
  if (cfg.regionCountry) url.searchParams.set("region_country", cfg.regionCountry);
  if (options.loginHint) url.searchParams.set("login_hint", options.loginHint);
  if (options.prompt === "none") url.searchParams.set("prompt", "none");

  return {
    url: url.toString(),
    transaction: {
      state,
      nonce,
      codeVerifier,
      returnTo: options.returnTo,
      createdAt: Date.now(),
      ...(options.prompt ? { prompt: options.prompt } : {}),
    },
  };
}

function basicAuth(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString("base64")}`;
}

async function requestToken(
  cfg: CustomerAuthConfig,
  body: URLSearchParams,
  failureCode: string,
): Promise<Record<string, unknown>> {
  let oidc;
  try {
    oidc = await getOidcDiscovery(cfg.storeDomain);
  } catch {
    throw new OAuthError("discovery_failed");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
    "User-Agent": USER_AGENT,
  };
  if (cfg.hasClientSecret) {
    headers.Authorization = basicAuth(cfg.clientId, cfg.clientSecret);
  }

  let res: Response;
  try {
    res = await fetch(oidc.token_endpoint, {
      method: "POST",
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new OAuthError(failureCode);
  }
  if (!res.ok) {
    // Never surface the provider's raw error body or tokens.
    throw new OAuthError(failureCode);
  }
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new OAuthError(failureCode);
  }
  if (!json || typeof json !== "object") throw new OAuthError(failureCode);
  return json as Record<string, unknown>;
}

export type IdTokenClaims = {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  iat?: number;
  nonce?: string;
  [key: string]: unknown;
};

function decodeJwtPart(part: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("invalid");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new OAuthError("invalid_token");
  }
}

function findJwk(keys: Jwk[], kid: unknown): Jwk | undefined {
  if (typeof kid === "string" && kid) {
    const exact = keys.find((k) => k.kid === kid);
    if (exact) return exact;
  }
  return keys.find(
    (k) =>
      (k.kty === "RSA" || k.kty === "EC") &&
      (!k.use || k.use === "sig"),
  );
}

/**
 * Verify a JWT ID token signature against Shopify's JWKS and validate its
 * issuer, audience, expiry and (during login) nonce.
 */
export async function verifyIdToken(
  idToken: string,
  expected: { nonce?: string; allowRefresh?: boolean } = {},
): Promise<IdTokenClaims> {
  const cfg = getCustomerAuthConfig();
  if (!cfg.storeDomain || !cfg.clientId) throw new OAuthError("invalid_token");
  if (typeof idToken !== "string" || idToken.length > 8000) {
    throw new OAuthError("invalid_token");
  }
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new OAuthError("invalid_token");
  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeJwtPart(encodedHeader);
  const claims = decodeJwtPart(encodedPayload) as IdTokenClaims;
  if (header.alg !== "RS256" && header.alg !== "ES256") {
    throw new OAuthError("invalid_token");
  }
  if (claims.iss && typeof claims.iss !== "string") {
    throw new OAuthError("invalid_token");
  }

  let oidc;
  try {
    oidc = await getOidcDiscovery(cfg.storeDomain);
  } catch {
    throw new OAuthError("invalid_token");
  }

  const signature = Buffer.from(encodedSignature, "base64url");
  const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, "utf8");
  let keys: Jwk[] = [];
  try {
    keys = await getJwks(oidc.jwks_uri, false);
  } catch {
    throw new OAuthError("invalid_token");
  }

  const verifyWith = (jwk: Jwk): boolean => {
    try {
      if (header.alg === "ES256" && jwk.kty !== "EC") return false;
      if (header.alg === "RS256" && jwk.kty !== "RSA") return false;
      const key = createPublicKey({
        key: jwk as unknown as import("node:crypto").JsonWebKey,
        format: "jwk",
      });
      if (header.alg === "ES256") {
        return cryptoVerify(
          "sha256",
          signingInput,
          { key, dsaEncoding: "ieee-p1363" },
          signature,
        );
      }
      return cryptoVerify("RSA-SHA256", signingInput, key, signature);
    } catch {
      return false;
    }
  };

  let jwk = findJwk(keys, header.kid);
  let valid = Boolean(jwk && verifyWith(jwk));
  if (!valid) {
    // Key rotation: refresh JWKS once and retry.
    try {
      keys = await getJwks(oidc.jwks_uri, true);
    } catch {
      keys = [];
    }
    jwk = findJwk(keys, header.kid);
    valid = Boolean(jwk && verifyWith(jwk));
  }
  if (!valid) throw new OAuthError("invalid_token");

  // Claims validation.
  if (claims.iss !== oidc.issuer) throw new OAuthError("invalid_token");
  const aud = claims.aud;
  const audOk =
    typeof aud === "string"
      ? aud === cfg.clientId
      : Array.isArray(aud) && aud.includes(cfg.clientId);
  if (!audOk) throw new OAuthError("invalid_token");
  if (typeof claims.sub !== "string" || !claims.sub) {
    throw new OAuthError("invalid_token");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp <= nowSec - 30) {
    throw new OAuthError("invalid_token");
  }
  if (typeof claims.iat === "number" && claims.iat > nowSec + 120) {
    throw new OAuthError("invalid_token");
  }
  if (expected.nonce !== undefined) {
    if (typeof claims.nonce !== "string" || !safeEqual(claims.nonce, expected.nonce)) {
      throw new OAuthError("invalid_token");
    }
  }
  return claims;
}

function parseExpiresIn(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 3600;
  return Math.min(Math.floor(n), 60 * 60 * 24);
}

/** Exchange the authorization code (with PKCE verifier) for tokens. */
export async function exchangeAuthorizationCode(input: {
  code: string;
  codeVerifier: string;
  nonce: string;
}): Promise<TokenSet> {
  const cfg = getCustomerAuthConfig();
  assertConfigured(cfg);

  const body = new URLSearchParams();
  body.set("grant_type", "authorization_code");
  body.set("client_id", cfg.clientId);
  body.set("redirect_uri", cfg.redirectUri);
  body.set("code", input.code);
  body.set("code_verifier", input.codeVerifier);

  const json = await requestToken(cfg, body, "token_exchange_failed");

  const accessToken = json.access_token;
  const idToken = json.id_token;
  if (typeof accessToken !== "string" || !accessToken) {
    throw new OAuthError("token_exchange_failed");
  }
  if (typeof idToken !== "string" || !idToken) {
    throw new OAuthError("invalid_token");
  }
  // Validates signature, issuer, audience, expiry and nonce.
  const claims = await verifyIdToken(idToken, { nonce: input.nonce });

  return {
    accessToken,
    idToken,
    refreshToken:
      typeof json.refresh_token === "string" && json.refresh_token
        ? json.refresh_token
        : undefined,
    expiresInSec: parseExpiresIn(json.expires_in),
    scope: typeof json.scope === "string" ? json.scope : undefined,
    ...(typeof claims.sub === "string" ? { sub: claims.sub } : {}),
  };
}

/** Renew tokens using the server-side refresh token. */
export async function refreshAccessToken(
  refreshToken: string,
  previousIdToken?: string,
): Promise<TokenSet> {
  const cfg = getCustomerAuthConfig();
  assertConfigured(cfg);

  const body = new URLSearchParams();
  body.set("grant_type", "refresh_token");
  body.set("client_id", cfg.clientId);
  body.set("refresh_token", refreshToken);

  const json = await requestToken(cfg, body, "refresh_failed");
  const accessToken = json.access_token;
  if (typeof accessToken !== "string" || !accessToken) {
    throw new OAuthError("refresh_failed");
  }

  let idToken = previousIdToken || "";
  let sub: string | undefined;
  if (typeof json.id_token === "string" && json.id_token) {
    const claims = await verifyIdToken(json.id_token, { allowRefresh: true });
    idToken = json.id_token;
    if (typeof claims.sub === "string" && claims.sub) sub = claims.sub;
  }
  if (!idToken) throw new OAuthError("refresh_failed");

  return {
    accessToken,
    idToken,
    refreshToken:
      typeof json.refresh_token === "string" && json.refresh_token
        ? json.refresh_token
        : refreshToken,
    expiresInSec: parseExpiresIn(json.expires_in),
    scope: typeof json.scope === "string" ? json.scope : undefined,
    ...(sub ? { sub } : {}),
  };
}

/** Build the Shopify end-session URL using the stored ID token. */
export async function buildLogoutUrl(idToken: string): Promise<string> {
  const cfg = getCustomerAuthConfig();
  if (!cfg.storeDomain) throw new OAuthError("not_configured");
  const oidc = await getOidcDiscovery(cfg.storeDomain);
  const url = new URL(oidc.end_session_endpoint);
  if (idToken) url.searchParams.set("id_token_hint", idToken);
  url.searchParams.set("post_logout_redirect_uri", cfg.postLogoutRedirectUri);
  return url.toString();
}
