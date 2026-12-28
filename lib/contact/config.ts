// Server-only contact configuration. Public business details are only shown
// when explicitly configured and valid — never placeholders or invented data.
import "server-only";
import { getSessionSecret, getSiteOrigin } from "@/lib/auth/config";
import { cleanText, isValidEmail, safeHttpUrl } from "@/lib/validation";
import type { PublicContactInfo } from "./types";

export type { PublicContactInfo };

export type ContactConfig = {
  sendConfigured: boolean;
  /** Development only: no Resend key — enquiries are logged locally instead
   * of sent. Always false in production, where real sending is required. */
  devSink: boolean;
  missing: string[];
  resendApiKey: string;
  toEmail: string;
  fromEmail: string;
  sessionSecret: string | null;
  publicSiteOrigin: string;
  publicInfo: PublicContactInfo;
};

function env(name: string): string {
  return (process.env[name] || "").trim();
}

function parseFromHeader(raw: string): string | null {
  if (!raw || raw.length > 320) return null;
  if (/[\r\n\u0000-\u001F\u007F]/.test(raw)) return null;
  const angled = /^(.*?)\s*<([^<>]+)>$/.exec(raw);
  if (angled) {
    const displayName = angled[1].trim();
    const email = angled[2].trim();
    if (
      displayName &&
      (displayName.length > 80 || /[<>]/.test(displayName))
    ) {
      return null;
    }
    return isValidEmail(email) ? raw : null;
  }
  return isValidEmail(raw) ? raw : null;
}

function parsePhone(raw: string): string | null {
  const cleaned = cleanText(raw, 40);
  if (!cleaned) return null;
  if (!/^[+0-9().\-\s]{6,40}$/.test(cleaned)) return null;
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 6) return null;
  return cleaned;
}

function splitLines(raw: string, maxLength: number): string[] {
  const cleaned = cleanText(raw, maxLength, { multiline: true });
  if (!cleaned) return [];
  return cleaned
    // Support both real newlines and literal "\n" sequences in env values.
    .split(/\r?\n|\\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function getPublicContactInfo(): PublicContactInfo {
  const businessEmailRaw = env("CONTACT_BUSINESS_EMAIL");
  const businessEmail = isValidEmail(businessEmailRaw)
    ? businessEmailRaw
    : null;

  const whatsapp = safeHttpUrl(env("CONTACT_WHATSAPP_URL"));
  const whatsappUrl =
    whatsapp && whatsapp.startsWith("https://") ? whatsapp : null;

  return {
    email: businessEmail,
    phone: parsePhone(env("CONTACT_PHONE")),
    whatsappUrl,
    addressLines: splitLines(env("CONTACT_ADDRESS"), 400),
    hoursLines: splitLines(env("CONTACT_HOURS"), 240),
  };
}

export function getContactConfig(): ContactConfig {
  const resendApiKey = env("RESEND_API_KEY");
  const toRaw = env("CONTACT_TO_EMAIL");
  const toEmail = isValidEmail(toRaw) ? toRaw : "";
  const fromRaw = env("CONTACT_FROM_EMAIL");
  const fromEmail = parseFromHeader(fromRaw) || "";
  const sessionSecret = getSessionSecret();

  const missing: string[] = [];
  if (!resendApiKey) missing.push("RESEND_API_KEY");
  if (!toEmail) missing.push("CONTACT_TO_EMAIL");
  if (!fromEmail) missing.push("CONTACT_FROM_EMAIL");
  if (!sessionSecret) missing.push("CUSTOMER_SESSION_SECRET");

  return {
    sendConfigured: Boolean(
      resendApiKey && toEmail && fromEmail && sessionSecret,
    ),
    devSink: process.env.NODE_ENV !== "production" && !resendApiKey,
    missing,
    resendApiKey,
    toEmail,
    fromEmail,
    sessionSecret,
    publicSiteOrigin: getSiteOrigin(),
    publicInfo: getPublicContactInfo(),
  };
}
