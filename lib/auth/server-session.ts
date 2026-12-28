// Read-only session helpers for Server Components. Cookie mutations happen
// in Route Handlers, Server Actions and `proxy.ts`.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAMES } from "./config";
import {
  isAccessTokenExpiring,
  isValidCsrfToken,
  readSessionFromCookies,
  type SessionData,
} from "./session";

export async function getServerSession(): Promise<SessionData | null> {
  const store = await cookies();
  return readSessionFromCookies((name) => store.get(name)?.value);
}

/**
 * Require an authenticated session on a protected page. Expired access
 * tokens are treated as unauthenticated (proactive refresh happens in
 * `proxy.ts` before the page renders).
 */
export async function requirePageSession(nextPath?: string): Promise<SessionData> {
  const session = await getServerSession();
  if (!session) {
    const next = nextPath ? `?next=${encodeURIComponent(nextPath)}` : "";
    redirect(`/account${next}`);
  }
  if (isAccessTokenExpiring(session, 0)) {
    // Try a silent OIDC renewal (prompt=none) via Shopify before asking the
    // customer to sign in again. The callback returns them to `nextPath`.
    redirect(`/api/auth/renew?next=${encodeURIComponent(nextPath || "/account")}`);
  }
  return session;
}

/** CSRF token for authenticated client forms; `proxy.ts` seeds the cookie. */
export async function getServerCsrfToken(): Promise<string> {
  const store = await cookies();
  const token = store.get(COOKIE_NAMES.csrf)?.value;
  return isValidCsrfToken(token) ? token : "";
}
