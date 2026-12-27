// Server-only Shopify Storefront GraphQL client. Never import in client code:
// the token below must never reach the browser.
import "server-only";
const domain = process.env.SHOPIFY_STORE_DOMAIN;
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
const version = process.env.SHOPIFY_STOREFRONT_API_VERSION || "2025-07";
export const shopifyConfigured = Boolean(domain && token);
const endpoint = `https://${domain}/api/${version}/graphql.json`;

export async function shopify<T>(query: string, variables: Record<string, unknown> = {}, revalidate = 60): Promise<T> {
  if (!shopifyConfigured) throw new Error("Shopify env vars not configured");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token! },
    body: JSON.stringify({ query, variables }),
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`Shopify ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data?: T; errors?: unknown };
  if (json.errors) throw new Error(`Shopify GraphQL: ${JSON.stringify(json.errors)}`);
  return json.data as T;
}
