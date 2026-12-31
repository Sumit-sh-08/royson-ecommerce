// Server-only Shopify Storefront GraphQL client. Never import in client code:
// the token below must never reach the browser.
import "server-only";

/** Normalise a user-supplied domain to a bare host: strips scheme/path/slash. */
export function normalizeStoreDomain(raw?: string): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .split("?")[0]
    .toLowerCase();
}

export const SHOPIFY_API_VERSION = process.env.SHOPIFY_STOREFRONT_API_VERSION || "2026-10";
const domain = normalizeStoreDomain(process.env.SHOPIFY_STORE_DOMAIN);
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || "";

export type ShopifyConfig = {
  domain: string;
  version: string;
  /** True when domain + token are both present (may still be *wrong* values). */
  configured: boolean;
  /** Variable names that are missing — never their values. */
  missing: string[];
  /** Storefront API only works against the myshopify.com host. */
  domainIsMyshopify: boolean;
  endpoint: string;
};

export function getShopifyConfig(): ShopifyConfig {
  const missing: string[] = [];
  if (!domain) missing.push("SHOPIFY_STORE_DOMAIN");
  if (!token) missing.push("SHOPIFY_STOREFRONT_ACCESS_TOKEN");
  return {
    domain,
    version: SHOPIFY_API_VERSION,
    configured: missing.length === 0,
    missing,
    domainIsMyshopify: domain.endsWith(".myshopify.com"),
    endpoint: domain ? `https://${domain}/api/${SHOPIFY_API_VERSION}/graphql.json` : "",
  };
}

export const shopifyConfigured = Boolean(domain && token);

/** Configuration problem (missing/invalid env) — safe to describe by name only. */
export class ShopifyNotConfiguredError extends Error {
  readonly missing: string[];
  constructor(missing: string[], hint?: string) {
    super(
      `Shopify is not configured (missing: ${missing.join(", ") || "valid values"}).` +
        (hint ? ` ${hint}` : ""),
    );
    this.name = "ShopifyNotConfiguredError";
    this.missing = missing;
  }
}

/** Upstream/network/GraphQL failure. Message never contains the token. */
export class ShopifyRequestError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ShopifyRequestError";
    this.status = status;
  }
}

function scrub(text: string): string {
  // Defence in depth: never let a credential echoed by an upstream body leak.
  return token ? text.split(token).join("[redacted]") : text;
}

export type ShopifyRequestOptions = {
  headers?: Record<string, string>;
  noStore?: boolean;
};

export async function shopify<T>(
  query: string,
  variables: Record<string, unknown> = {},
  revalidate = 60,
  options: ShopifyRequestOptions = {},
): Promise<T> {
  const cfg = getShopifyConfig();
  if (!cfg.configured) {
    throw new ShopifyNotConfiguredError(
      cfg.missing,
      cfg.domain && !cfg.domainIsMyshopify
        ? `SHOPIFY_STORE_DOMAIN "${cfg.domain}" is not a myshopify.com domain; the Storefront API requires your verified myshopify.com domain (Shopify Admin → Settings → Domains).`
        : "Set SHOPIFY_STORE_DOMAIN and SHOPIFY_STOREFRONT_ACCESS_TOKEN (see SHOPIFY_SETUP.md).",
    );
  }
  if (!cfg.domainIsMyshopify) {
    throw new ShopifyNotConfiguredError(
      ["SHOPIFY_STORE_DOMAIN"],
      `"${cfg.domain}" is not a myshopify.com domain; use your verified myshopify.com domain instead of a custom domain.`,
    );
  }
  let res: Response;
  try {
    res = await fetch(cfg.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": token,
        ...(options.headers || {}),
      },
      body: JSON.stringify({ query, variables }),
      ...(options.noStore ? { cache: "no-store" } : { next: { revalidate } }),
    });
  } catch (err) {
    throw new ShopifyRequestError(
      `Could not reach Shopify (${cfg.domain}): ${err instanceof Error ? err.message : "network error"}`,
    );
  }
  if (!res.ok) {
    const body = scrub(await res.text().catch(() => "")).slice(0, 300);
    const hint =
      res.status === 401 || res.status === 403
        ? " The Storefront access token was rejected — check SHOPIFY_STOREFRONT_ACCESS_TOKEN belongs to the Headless channel of this store."
        : "";
    throw new ShopifyRequestError(`Shopify responded ${res.status}: ${body}.${hint}`, res.status);
  }
  const json = (await res.json()) as { data?: T; errors?: { message?: string }[] };
  if (json.errors?.length) {
    throw new ShopifyRequestError(
      `Shopify GraphQL error: ${json.errors.map((e) => e.message || "unknown").join("; ")}`,
    );
  }
  if (!json.data) throw new ShopifyRequestError("Shopify returned no data.");
  return json.data;
}
