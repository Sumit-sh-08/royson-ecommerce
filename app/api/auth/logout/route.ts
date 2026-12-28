// Secure logout: POST only, CSRF protected. Clears the encrypted session,
// CSRF and OAuth cookies, then redirects to Shopify's OIDC end-session
// endpoint so the Customer Accounts session is also ended.
import { NextResponse } from "next/server";
import { getCustomerAuthConfig } from "@/lib/auth/config";
import { buildLogoutUrl } from "@/lib/auth/oauth";
import {
  clearCsrfCookie,
  clearOAuthTransactionCookie,
  clearSessionCookies,
  readSessionFromRequest,
  verifyCsrfRequest,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NO_STORE = "private, no-store, max-age=0";

function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": NO_STORE } },
  );
}

export async function POST(req: Request) {
  const cfg = getCustomerAuthConfig();
  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  let submittedToken: string | null = null;
  try {
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as unknown;
      if (body && typeof body === "object") {
        const record = body as Record<string, unknown>;
        if (typeof record.csrfToken === "string") {
          submittedToken = record.csrfToken;
        } else if (typeof record.csrf === "string") {
          submittedToken = record.csrf;
        }
      }
    } else if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const form = await req.formData();
      const token = form.get("csrf") ?? form.get("csrf_token");
      if (typeof token === "string") submittedToken = token;
    }
  } catch {
    return jsonError(400, "invalid_request");
  }

  if (!verifyCsrfRequest(req, submittedToken)) {
    return jsonError(403, "csrf_failed");
  }

  const session = readSessionFromRequest(req);
  let logoutUrl: string | null = null;
  if (session?.idToken) {
    try {
      logoutUrl = await buildLogoutUrl(session.idToken);
    } catch {
      logoutUrl = null;
    }
  }

  const fallback = `${cfg.siteOrigin}/account?logged_out=1`;
  const res = NextResponse.redirect(logoutUrl || fallback, 303);
  res.headers.set("Cache-Control", NO_STORE);
  clearSessionCookies(res, cfg);
  clearOAuthTransactionCookie(res, cfg);
  clearCsrfCookie(res, cfg);
  return res;
}

export async function GET() {
  return NextResponse.json(
    { error: "method_not_allowed" },
    { status: 405, headers: { Allow: "POST", "Cache-Control": NO_STORE } },
  );
}
