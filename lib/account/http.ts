// Helpers shared by authenticated account route handlers: no-store JSON
// responses, session extraction, JSON body limits and error normalisation.
// Never returns tokens or upstream error bodies to the browser.
import "server-only";
import { NextResponse } from "next/server";
import { AccountApiError } from "./customer";
import {
  isAccessTokenExpiring,
  readSessionFromRequest,
  type SessionData,
} from "@/lib/auth/session";

export const NO_STORE = "private, no-store, max-age=0, no-cache";

export function jsonNoStore<T>(
  body: T,
  status = 200,
  headers: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": NO_STORE, ...headers },
  });
}

export function apiError(
  status: number,
  error: string,
  message?: string,
  fields?: Record<string, string>,
): NextResponse {
  return jsonNoStore(
    {
      error,
      ...(message ? { message } : {}),
      ...(fields && Object.keys(fields).length > 0 ? { fields } : {}),
    },
    status,
  );
}

/** Returns a usable (non-expired) session from the request cookies. */
export function getApiSession(req: Request): SessionData | null {
  const session = readSessionFromRequest(req);
  if (!session || isAccessTokenExpiring(session, 0)) return null;
  return session;
}

export async function readJsonObject(
  req: Request,
  maxBytes = 16_000,
): Promise<
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; response: NextResponse }
> {
  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return { ok: false, response: apiError(415, "unsupported_media_type") };
  }
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, response: apiError(413, "payload_too_large") };
  }
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, response: apiError(400, "invalid_request") };
  }
  if (text.length > maxBytes) {
    return { ok: false, response: apiError(413, "payload_too_large") };
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, response: apiError(400, "invalid_json") };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, response: apiError(400, "invalid_json") };
  }
}

export function handleAccountApiError(err: unknown): NextResponse {
  if (err instanceof AccountApiError) {
    if (err.status === 401) return apiError(401, "session_expired");
    if (err.status === 404) return apiError(404, "not_found");
    if (err.status === 429) return apiError(429, "too_many_requests");
    if (err.status === 400 && err.userErrors && err.userErrors.length > 0) {
      const message = String(err.userErrors[0]?.message || "")
        .replace(/\s+/g, " ")
        .slice(0, 220);
      return apiError(
        400,
        "validation_failed",
        message || "Please check the details and try again.",
      );
    }
    if (err.status >= 500 || err.status === 503 || err.status === 502) {
      return apiError(503, "service_unavailable");
    }
    return apiError(400, "request_failed");
  }
  return apiError(500, "server_error");
}
