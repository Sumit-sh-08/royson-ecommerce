// Lightweight auth status probe for storefront UI (e.g. to attach buyer
// identity / silent SSO at checkout). Returns a boolean only — never tokens,
// email addresses or any customer data.
import { NextResponse } from "next/server";
import { getCustomerAuthConfig } from "@/lib/auth/config";
import {
  applySessionCookies,
  clearSessionCookies,
  isAccessTokenExpiring,
  readSessionFromRequest,
  refreshSession,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NO_STORE = "private, no-store, max-age=0";

function status(authenticated: boolean): NextResponse {
  return NextResponse.json(
    { authenticated },
    { headers: { "Cache-Control": NO_STORE } },
  );
}

export async function GET(req: Request) {
  const cfg = getCustomerAuthConfig();
  const session = readSessionFromRequest(req);
  if (!session || !cfg.sessionSecret) return status(false);

  if (isAccessTokenExpiring(session, 0)) {
    if (cfg.configured && session.refreshToken) {
      const refreshed = await refreshSession(session);
      if (refreshed) {
        const res = status(true);
        applySessionCookies(res, refreshed, cfg);
        return res;
      }
    }
    const res = status(false);
    clearSessionCookies(res, cfg);
    return res;
  }

  return status(true);
}
