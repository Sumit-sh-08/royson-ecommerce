// Issues (or returns) the per-browser CSRF token used by authenticated
// account mutations and sign-out. The token is only readable by same-origin
// JavaScript and is bound to an HttpOnly cookie (double-submit pattern).
import { NextResponse } from "next/server";
import { getCustomerAuthConfig } from "@/lib/auth/config";
import {
  applyCsrfCookie,
  getCsrfTokenFromRequest,
  newCsrfToken,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NO_STORE = "private, no-store, max-age=0";

export async function GET(req: Request) {
  const cfg = getCustomerAuthConfig();
  const existing = getCsrfTokenFromRequest(req);
  const token = existing ?? newCsrfToken();
  const res = NextResponse.json(
    { token },
    { headers: { "Cache-Control": NO_STORE } },
  );
  if (!existing) applyCsrfCookie(res, token, cfg);
  return res;
}
