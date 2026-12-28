// Public contact form endpoint. Validates on the server, applies signed-form /
// honeypot / persistent rate-limit protections, and reports success only
// after Resend accepts the message. Never fabricates delivery.
import { NextResponse } from "next/server";
import { getContactConfig } from "@/lib/contact/config";
import { verifyContactFormToken } from "@/lib/contact/token";
import { validateContactInput } from "@/lib/contact/validation";
import { buildContactEmail } from "@/lib/contact/email";
import {
  consumeContactRateLimit,
  isContactRateLimitReady,
} from "@/lib/contact/rate-limit";
import { hmacHex } from "@/lib/auth/crypto";
import { getClientIp } from "@/lib/http/ip";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
} as const;

function json(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { ...NO_STORE_HEADERS, ...extraHeaders },
  });
}

async function readLimitedText(
  req: Request,
  maxBytes: number,
): Promise<string | null> {
  const contentLength = req.headers.get("content-length");
  if (contentLength) {
    const length = Number(contentLength);
    if (!Number.isFinite(length) || length > maxBytes) return null;
  }
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      out += decoder.decode(value, { stream: true });
    }
    out += decoder.decode();
    return out;
  } catch {
    return null;
  }
}

function isSameOriginRequest(req: Request, siteOrigin: string): boolean {
  const fetchSite = (req.headers.get("sec-fetch-site") || "").toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }
  const origin = req.headers.get("origin");
  if (!origin) return true;
  let originValue: string;
  try {
    originValue = new URL(origin).origin;
  } catch {
    return false;
  }
  if (originValue === siteOrigin) return true;
  try {
    return originValue === new URL(req.url).origin;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const config = getContactConfig();
  const devSink = config.devSink && !config.resendApiKey;
  if ((!config.sendConfigured && !devSink) || !config.sessionSecret) {
    return json(
      {
        error: "not_configured",
        message:
          "The contact form isn't available right now. Please try again later.",
      },
      503,
    );
  }

  if (!isContactRateLimitReady()) {
    return json(
      {
        error: "service_unavailable",
        message:
          "We couldn't send your message right now. Please try again in a moment.",
      },
      503,
    );
  }

  if (!isSameOriginRequest(req, config.publicSiteOrigin ?? "")) {
    return json({ error: "forbidden" }, 403);
  }

  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return json({ error: "invalid_input", message: "Invalid request." }, 415);
  }

  const text = await readLimitedText(req, 32_000);
  if (text === null) {
    return json(
      { error: "invalid_input", message: "Your message is too large." },
      413,
    );
  }
  if (!text) {
    return json({ error: "invalid_input", message: "Invalid request." }, 400);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json({ error: "invalid_input", message: "Invalid request." }, 400);
  }

  const parsed = validateContactInput(raw);
  if (!parsed.ok) {
    return json(
      { error: "invalid_input", field: parsed.field, message: parsed.message },
      400,
    );
  }
  const payload = parsed.value;

  const tokenResult = verifyContactFormToken(
    payload.formToken,
    config.sessionSecret,
  );
  if (!tokenResult.ok) {
    return json(
      {
        error: "form_expired",
        message:
          "Your form session expired. Please refresh the page and try again.",
      },
      400,
    );
  }

  const secret = config.sessionSecret;
  const clientIp = getClientIp(req);

  try {
    if (clientIp) {
      const ipHash = hmacHex(`contact-ip:${clientIp}`, secret);
      const ipLimit = await consumeContactRateLimit({
        scope: "ip",
        identifierHash: ipHash,
        limit: 5,
        windowSec: 15 * 60,
      });
      if (!ipLimit.allowed) {
        if (ipLimit.reason === "limited") {
          return json(
            {
              error: "rate_limited",
              message:
                "Too many messages have been sent. Please wait a few minutes and try again.",
            },
            429,
            { "Retry-After": String(ipLimit.retryAfterSec) },
          );
        }
        return json(
          {
            error: "service_unavailable",
            message:
              "We couldn't send your message right now. Please try again in a moment.",
          },
          503,
        );
      }
    }

    const emailHash = hmacHex(
      `contact-email:${payload.email.toLowerCase()}`,
      secret,
    );
    const emailLimit = await consumeContactRateLimit({
      scope: "email",
      identifierHash: emailHash,
      limit: 3,
      windowSec: 15 * 60,
    });
    if (!emailLimit.allowed) {
      if (emailLimit.reason === "limited") {
        return json(
          {
            error: "rate_limited",
            message:
              "Too many messages have been sent from this email address. Please wait a few minutes and try again.",
          },
          429,
          { "Retry-After": String(emailLimit.retryAfterSec) },
        );
      }
      return json(
        {
          error: "service_unavailable",
          message:
            "We couldn't send your message right now. Please try again in a moment.",
        },
        503,
      );
    }
  } catch {
    return json(
      {
        error: "service_unavailable",
        message:
          "We couldn't send your message right now. Please try again in a moment.",
      },
      503,
    );
  }

  const email = buildContactEmail(payload, {
    submittedAt: new Date().toISOString(),
    toEmail: config.toEmail,
  });

  if (devSink) {
    // Local development without a Resend key: surface the composed enquiry
    // in the dev-server terminal instead of sending it. Never active in
    // production — there, missing Resend configuration returns 503 above.
    console.info(
      `[contact][dev] RESEND_API_KEY not set — enquiry NOT emailed, logged locally:\n${email.text}`,
    );
    return json({ ok: true, devSink: true }, 200);
  }

  let resendRes: Response;
  try {
    resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: [config.toEmail],
        reply_to: payload.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    console.error("[contact] Resend request failed: network error");
    return json(
      {
        error: "send_failed",
        message:
          "We couldn't send your message right now. Please try again in a moment.",
      },
      502,
    );
  }

  if (!resendRes.ok) {
    // Log only the HTTP status — never message contents or customer details.
    console.error(`[contact] Resend rejected request: status ${resendRes.status}`);
    return json(
      {
        error: "send_failed",
        message:
          "We couldn't send your message right now. Please try again in a moment.",
      },
      502,
    );
  }

  return json({ ok: true }, 200);
}
