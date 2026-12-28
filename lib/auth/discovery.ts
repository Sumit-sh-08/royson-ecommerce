// Server-side OpenID Connect + Customer Account API discovery.
// Shopify recommends resolving endpoints from the discovery documents rather
// than hardcoding shop-specific URLs or API versions.
//
// Imported by `proxy.ts` (token refresh), so no `server-only` marker here.
import { USER_AGENT } from "./config";

export type OidcDiscovery = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  end_session_endpoint: string;
  jwks_uri: string;
};

export type CustomerApiDiscovery = {
  graphql_api: string;
  mcp_api?: string;
};

type CacheEntry<T> = { value: T; expiresAt: number };

const TTL_MS = 60 * 60 * 1000; // 1 hour
const cache = new Map<string, CacheEntry<unknown>>();

function cacheGet<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value as T;
}

function cacheSet<T>(key: string, value: T, ttlMs = TTL_MS): void {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Discovery request failed (${res.status})`);
  return res.json();
}

function requireHttpsUrl(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`Invalid ${label}`);
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error(`Insecure ${label}`);
  return url.toString();
}

export async function getOidcDiscovery(
  storeDomain: string,
): Promise<OidcDiscovery> {
  const domain = storeDomain.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(domain)) {
    throw new Error("Invalid store domain");
  }
  const key = `oidc:${domain}`;
  const hit = cacheGet<OidcDiscovery>(key);
  if (hit) return hit;

  const raw = (await fetchJson(
    `https://${domain}/.well-known/openid-configuration`,
  )) as Record<string, unknown>;

  const config: OidcDiscovery = {
    issuer: requireHttpsUrl(raw.issuer, "issuer"),
    authorization_endpoint: requireHttpsUrl(
      raw.authorization_endpoint,
      "authorization_endpoint",
    ),
    token_endpoint: requireHttpsUrl(raw.token_endpoint, "token_endpoint"),
    end_session_endpoint: requireHttpsUrl(
      raw.end_session_endpoint,
      "end_session_endpoint",
    ),
    jwks_uri: requireHttpsUrl(raw.jwks_uri, "jwks_uri"),
  };
  cacheSet(key, config);
  return config;
}

export async function getCustomerApiDiscovery(
  storeDomain: string,
): Promise<CustomerApiDiscovery> {
  const domain = storeDomain.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(domain)) {
    throw new Error("Invalid store domain");
  }
  const key = `customer-api:${domain}`;
  const hit = cacheGet<CustomerApiDiscovery>(key);
  if (hit) return hit;

  const raw = (await fetchJson(
    `https://${domain}/.well-known/customer-account-api`,
  )) as Record<string, unknown>;

  const config: CustomerApiDiscovery = {
    graphql_api: requireHttpsUrl(raw.graphql_api, "graphql_api"),
    ...(typeof raw.mcp_api === "string"
      ? { mcp_api: requireHttpsUrl(raw.mcp_api, "mcp_api") }
      : {}),
  };
  cacheSet(key, config);
  return config;
}

/** JWKS keys, cached lightly and refreshed on unknown `kid`. */
export type Jwk = {
  kty: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
  [key: string]: unknown;
};

export async function getJwks(
  jwksUri: string,
  forceRefresh = false,
): Promise<Jwk[]> {
  const key = `jwks:${jwksUri}`;
  if (!forceRefresh) {
    const hit = cacheGet<Jwk[]>(key);
    if (hit) return hit;
  }
  const raw = (await fetchJson(jwksUri)) as { keys?: unknown };
  if (!Array.isArray(raw.keys)) throw new Error("Invalid JWKS response");
  const keys = raw.keys.filter(
    (k): k is Jwk =>
      Boolean(k) &&
      typeof k === "object" &&
      typeof (k as Jwk).kty === "string",
  );
  cacheSet(key, keys, 15 * 60 * 1000);
  return keys;
}
