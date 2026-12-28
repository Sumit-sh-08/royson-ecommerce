import type { Metadata } from "next";
import { getAccountContext } from "@/lib/account/page-helpers";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";
import { ProfileForm } from "@/components/account/ProfileForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Personal Information",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const nextPath = "/account/profile";
  const result = await getAccountContext(nextPath);
  if (!result.ok) {
    return <AccountLoadFailure csrfToken={result.csrfToken} nextPath={nextPath} />;
  }
  const { context } = result;

  return (
    <AccountShell
      profile={context.profile}
      csrfToken={context.csrfToken}
      title="Personal Information"
      description="Review your profile and update the details Shopify supports for your customer account."
    >
      <ProfileForm
        csrfToken={context.csrfToken}
        initial={{
          firstName: context.profile.firstName,
          lastName: context.profile.lastName,
          email: context.profile.email,
          phoneNumber: context.profile.phoneNumber,
        }}
      />
    </AccountShell>
  );
}
