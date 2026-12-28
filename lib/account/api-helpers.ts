// Shared server-side helpers for authenticated account API routes.
import "server-only";
import { NextResponse } from "next/server";
import { getCustomerAuthConfig } from "@/lib/auth/config";
import {
  applySessionCookies,
  isAccessTokenExpiring,
  readSessionFromRequest,
  refreshSession,
  verifyCsrfRequest,
  type SessionData,
} from "@/lib/auth/session";
import { AccountApiError, type CustomerUserError } from "./customer";

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
};

export function jsonNoStore(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { ...NO_STORE_HEADERS, ...headers },
  });
}

export type JsonBodyResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; response: NextResponse };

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

export async function readJsonObject(
  req: Request,
  maxBytes = 24_000,
): Promise<JsonBodyResult> {
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return {
      ok: false,
      response: jsonNoStore({ error: "invalid_input" }, 415),
    };
  }
  const text = await readLimitedText(req, maxBytes);
  if (text === null) {
    return {
      ok: false,
      response: jsonNoStore({ error: "invalid_input" }, 413),
    };
  }
  if (!text) {
    return {
      ok: false,
      response: jsonNoStore({ error: "invalid_input" }, 400),
    };
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonNoStore({ error: "invalid_input" }, 400),
      };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: jsonNoStore({ error: "invalid_input" }, 400),
    };
  }
}

export type CustomerApiGate =
  | { ok: true; session: SessionData; refreshed: SessionData | null }
  | { ok: false; response: NextResponse };

/**
 * Authenticate mutating account API requests. The customer is always derived
 * from the encrypted session cookie; no customer identifier is accepted from
 * the browser. Mutating calls must present a valid CSRF double-submit token.
 */
export async function requireCustomerApi(
  req: Request,
  options: { csrf?: boolean } = {},
): Promise<CustomerApiGate> {
  const cfg = getCustomerAuthConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      response: jsonNoStore({ error: "not_configured" }, 503),
    };
  }

  const session = readSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: jsonNoStore({ error: "unauthorized" }, 401),
    };
  }

  if (options.csrf && !verifyCsrfRequest(req)) {
    return {
      ok: false,
      response: jsonNoStore({ error: "csrf_failed" }, 403),
    };
  }

  if (isAccessTokenExpiring(session, 0)) {
    if (!session.refreshToken) {
      const res = jsonNoStore({ error: "session_expired" }, 401);
      applySessionCookies(res, null, cfg);
      return { ok: false, response: res };
    }
    const refreshed = await refreshSession(session);
    if (!refreshed) {
      const res = jsonNoStore({ error: "session_expired" }, 401);
      applySessionCookies(res, null, cfg);
      return { ok: false, response: res };
    }
    return { ok: true, session: refreshed, refreshed };
  }

  return { ok: true, session, refreshed: null };
}

/** Persist a refreshed session cookie on an otherwise-complete response. */
export function finalizeWithGate(
  res: NextResponse,
  gate: Extract<CustomerApiGate, { ok: true }>,
): NextResponse {
  if (gate.refreshed) {
    const cfg = getCustomerAuthConfig();
    applySessionCookies(res, gate.refreshed, cfg);
  }
  return res;
}

const KNOWN_CODE_MESSAGES: Record<string, string> = {
  CUSTOMER_ADDRESS_ALREADY_EXISTS:
    "This address is already saved in your address book.",
  DELETING_CUSTOMER_DEFAULT_ADDRESS_NOT_ALLOWED:
    "Set another address as default before deleting this one.",
  DEMOTING_CUSTOMER_DEFAULT_ADDRESS_NOT_ALLOWED:
    "Choose another address to be your default instead.",
  CONTAINS_URL: "This field can't contain links.",
};

function sanitizeShopifyMessage(
  errors: CustomerUserError[] | undefined,
): { message: string; field?: string } {
  const first = errors?.[0];
  if (!first) {
    return { message: "We couldn't save your changes. Please try again." };
  }
  const field = Array.isArray(first.field)
    ? first.field.find((f): f is string => typeof f === "string")
    : undefined;
  if (first.code && KNOWN_CODE_MESSAGES[first.code]) {
    return {
      message: KNOWN_CODE_MESSAGES[first.code],
      ...(field ? { field } : {}),
    };
  }
  const raw = typeof first.message === "string" ? first.message : "";
  const cleaned = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return {
    message:
      cleaned && /^[A-Za-z0-9 ,.'()/+-]+$/.test(cleaned)
        ? cleaned
        : "We couldn't save your changes. Please check the details and try again.",
    ...(field ? { field } : {}),
  };
}

/** Convert an upstream error into a safe JSON response, clearing the session
 * cookie when Shopify rejects the access token. */
export function accountErrorFinalResponse(err: unknown): NextResponse {
  const res = accountErrorResponse(err);
  if (res.status === 401) {
    try {
      applySessionCookies(res, null, getCustomerAuthConfig());
    } catch {
      /* cookie clearing must never throw */
    }
  }
  return res;
}

export function accountErrorResponse(err: unknown): NextResponse {
  if (err instanceof AccountApiError) {
    if (err.code === "user_error") {
      const { message, field } = sanitizeShopifyMessage(err.userErrors);
      return jsonNoStore(
        { error: "invalid_input", message, ...(field ? { field } : {}) },
        400,
      );
    }
    switch (err.code) {
      case "unauthorized":
        return jsonNoStore({ error: "session_expired" }, 401);
      case "throttled":
        return jsonNoStore(
          {
            error: "throttled",
            message: "Too many requests. Please wait a moment and try again.",
          },
          429,
        );
      case "not_found":
      case "address_not_found":
      case "customer_not_found":
        return jsonNoStore({ error: "not_found" }, 404);
      case "nothing_to_update":
        return jsonNoStore(
          { error: "invalid_input", message: "Nothing to update." },
          400,
        );
      case "update_failed":
      case "address_create_failed":
      case "address_delete_failed":
        return jsonNoStore(
          {
            error: "update_failed",
            message: "We couldn't save your changes. Please try again.",
          },
          400,
        );
      case "not_configured":
      case "discovery_failed":
        return jsonNoStore({ error: "service_unavailable" }, 503);
      default:
        return jsonNoStore(
          {
            error: "service_unavailable",
            message: "The account service is temporarily unavailable. Please try again.",
          },
          err.status === 429 ? 429 : 502,
        );
    }
  }
  return jsonNoStore(
    {
      error: "service_unavailable",
      message: "Something went wrong. Please try again.",
    },
    500,
  );
}
