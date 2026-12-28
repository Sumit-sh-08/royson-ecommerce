// Pure validation / sanitisation helpers shared by server and client code.
// No Node-only imports so these can be unit tested directly.

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (email.length < 6 || email.length > 254) return false;
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@")) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  if (
    !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(
      domain,
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Normalise user-entered text: trim, strip control characters, optionally
 * keep line breaks, and enforce a maximum length. Returns null when the value
 * is not a string or (after cleaning) exceeds the limit.
 */
export function cleanText(
  value: unknown,
  maxLength: number,
  options: { multiline?: boolean } = {},
): string | null {
  if (typeof value !== "string") return null;
  let text = value.replace(/\r\n?/g, "\n");
  if (options.multiline) {
    // Keep newlines and tabs; replace other control chars with spaces.
    text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    text = text
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .trim();
    if (text.length > maxLength) return null;
    return text;
  }
  text = text
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length > maxLength) return null;
  return text;
}

/** Validate and normalise an absolute http(s) URL (no embedded credentials). */
export function safeHttpUrl(value: unknown, maxLength = 2048): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > maxLength) return null;
  if (/[\u0000-\u001F\u007F]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function humanizeEnum(value: string): string {
  const cleaned = value.trim();
  if (!cleaned) return "";
  return cleaned
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
