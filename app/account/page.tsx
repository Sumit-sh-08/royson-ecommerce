import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  getCustomerAuthConfig,
  sanitizeReturnTo,
} from "@/lib/auth/config";
import {
  getServerCsrfToken,
  getServerSession,
} from "@/lib/auth/server-session";
import { isAccessTokenExpiring } from "@/lib/auth/session";
import {
  AccountApiError,
  getCustomerProfile,
} from "@/lib/account/customer";
import { AccountLogin } from "@/components/account/AccountLogin";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountOverview } from "@/components/account/AccountOverview";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: false },
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = sanitizeReturnTo(firstParam(params.next));
  const errorParam = firstParam(params.error);
  const error = typeof errorParam === "string" ? errorParam.slice(0, 64) : null;
  const loggedOut = firstParam(params.logged_out) === "1";
  const authCfg = getCustomerAuthConfig();

  const session = await getServerSession();
  if (!session) {
    return (
      <AccountLogin
        configured={authCfg.configured}
        error={error}
        next={next}
        loggedOut={loggedOut}
      />
    );
  }

  if (isAccessTokenExpiring(session, 0)) {
    redirect("/api/auth/renew?next=%2Faccount");
  }

  let profile;
  try {
    profile = await getCustomerProfile(session.accessToken);
  } catch (err) {
    const csrfToken = await getServerCsrfToken();
    if (err instanceof AccountApiError && err.status === 401) {
      return (
        <AccountLoadFailure
          csrfToken={csrfToken}
          nextPath="/account"
          title="Your session needs a refresh"
          message="We couldn't verify your sign-in with Shopify. Please sign in again to continue."
        />
      );
    }
    return <AccountLoadFailure csrfToken={csrfToken} nextPath="/account" />;
  }

  const csrfToken = await getServerCsrfToken();
  const firstName = profile.firstName.trim();
  return (
    <AccountShell
      profile={profile}
      csrfToken={csrfToken}
      title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
      description="Your orders, details and saved addresses — all in one considered place."
    >
      <AccountOverview profile={profile} />
    </AccountShell>
  );
}
