// Signed timing token for the public contact form. Bots that submit instantly
// or tamper with timestamps are rejected; legitimate users are unaffected.
import { hmacHex, safeEqual } from "../auth/crypto";

const VERSION = "v1";
const MIN_AGE_MS = 1000;
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

function signature(timestamp: string, secret: string): string {
  return hmacHex(`royson:contact-form:v1:${timestamp}`, secret);
}

export function createContactFormToken(
  secret: string,
  now: number = Date.now(),
): string {
  const ts = String(Math.floor(now));
  return `${VERSION}.${ts}.${signature(ts, secret)}`;
}

export type ContactTokenResult =
  | { ok: true; ageMs: number }
  | { ok: false; reason: "invalid" | "too_fast" | "expired" };

export function verifyContactFormToken(
  token: unknown,
  secret: string,
  now: number = Date.now(),
): ContactTokenResult {
  if (typeof token !== "string" || token.length > 200) {
    return { ok: false, reason: "invalid" };
  }
  if (!secret) return { ok: false, reason: "invalid" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== VERSION) {
    return { ok: false, reason: "invalid" };
  }
  const timestampRaw = parts[1];
  if (!/^\d{10,16}$/.test(timestampRaw)) return { ok: false, reason: "invalid" };
  const expected = signature(timestampRaw, secret);
  if (!safeEqual(parts[2], expected)) return { ok: false, reason: "invalid" };
  const timestamp = Number(timestampRaw);
  if (!Number.isFinite(timestamp)) return { ok: false, reason: "invalid" };
  const age = now - timestamp;
  if (age < 0) return { ok: false, reason: "invalid" };
  if (age < MIN_AGE_MS) return { ok: false, reason: "too_fast" };
  if (age > MAX_AGE_MS) return { ok: false, reason: "expired" };
  return { ok: true, ageMs: age };
}
