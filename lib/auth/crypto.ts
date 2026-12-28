// Server-only cryptography helpers: authenticated encryption for tokens
// stored in HttpOnly cookies, PKCE helpers, constant-time comparison and
// non-PII hashing for rate-limit keys.
//
// NOTE: imported by `proxy.ts` via the session module, so it intentionally
// avoids the `server-only` marker (it depends on node:crypto and therefore
// cannot be bundled for the browser). Never import from Client Components.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export type SealPurpose = "session" | "oauth";

const AUTH_TAG_LENGTH = 16;
const IV_LENGTH = 12;

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** PKCE S256 challenge from a high-entropy verifier. */
export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier, "utf8").digest("base64url");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hmacHex(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value, "utf8").digest("hex");
}

/** Constant-time string comparison that never throws on length mismatch. */
export function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function deriveKey(purpose: SealPurpose, secret: string): Buffer {
  // Domain-separated key derivation so session and OAuth cookies cannot be
  // swapped for one another.
  return createHash("sha256")
    .update(`royson-customer:${purpose}:v1:${secret}`, "utf8")
    .digest();
}

/**
 * AES-256-GCM encrypt a JSON value. Output format:
 *   v1.<iv>.<authTag>.<ciphertext>  (all base64url)
 */
export function sealJson(
  value: unknown,
  purpose: SealPurpose,
  secret: string,
): string {
  const key = deriveKey(purpose, secret);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  cipher.setAAD(Buffer.from(`royson:${purpose}:v1`, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function openJson<T>(
  token: string,
  purpose: SealPurpose,
  secret: string,
): T | null {
  if (!token || token.length > 40_000) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const ciphertext = Buffer.from(parts[3], "base64url");
    if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) return null;
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(purpose, secret), iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    decipher.setAAD(Buffer.from(`royson:${purpose}:v1`, "utf8"));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(plaintext) as T;
  } catch {
    return null;
  }
}
