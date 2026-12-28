// Server-only helpers shared by protected account pages.
import "server-only";
import { redirect } from "next/navigation";
import {
  getServerCsrfToken,
  requirePageSession,
} from "@/lib/auth/server-session";
import type { SessionData } from "@/lib/auth/session";
import type { CustomerProfileDTO } from "@/types/account";
import { AccountApiError, getCustomerProfile } from "./customer";

export type AccountPageContext = {
  session: SessionData;
  profile: CustomerProfileDTO;
  csrfToken: string;
};

export type AccountContextResult =
  | { ok: true; context: AccountPageContext }
  | { ok: false; error: "service_unavailable"; csrfToken: string };

/**
 * Require an authenticated customer and load their Shopify profile. Redirects
 * to the login/renew flow when unauthenticated or when Shopify rejects the
 * token. Never accepts any customer identifier from the request.
 */
export async function getAccountContext(
  nextPath: string,
): Promise<AccountContextResult> {
  const session = await requirePageSession(nextPath);
  const csrfToken = await getServerCsrfToken();
  try {
    const profile = await getCustomerProfile(session.accessToken);
    return { ok: true, context: { session, profile, csrfToken } };
  } catch (err) {
    if (err instanceof AccountApiError) {
      if (err.status === 401 || err.status === 404) {
        redirect(`/api/auth/login?next=${encodeURIComponent(nextPath)}`);
      }
    }
    return { ok: false, error: "service_unavailable", csrfToken };
  }
}
