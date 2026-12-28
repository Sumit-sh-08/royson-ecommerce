// Shopify Global ID helpers. Numeric route params are mapped back to GIDs on
// the server; customer-supplied GIDs are never trusted without ownership checks.

export function numericIdFromGid(gid: string, type: string): string | null {
  if (typeof gid !== "string") return null;
  const match = new RegExp(`^gid://shopify/${type}/(\\d{1,20})$`).exec(gid);
  return match ? match[1] : null;
}

export function addressGidFromNumeric(id: string): string | null {
  if (!/^\d{1,20}$/.test(id)) return null;
  return `gid://shopify/CustomerAddress/${id}`;
}

export function addressNumericId(gid: string): string | null {
  return numericIdFromGid(gid, "CustomerAddress");
}

export function isNumericId(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,20}$/.test(value);
}
