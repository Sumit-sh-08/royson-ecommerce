import type { Metadata } from "next";
import { getAccountContext } from "@/lib/account/page-helpers";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";
import { AddressBook } from "@/components/account/AddressBook";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved Addresses",
  robots: { index: false, follow: false },
};

export default async function AddressesPage() {
  const nextPath = "/account/addresses";
  const result = await getAccountContext(nextPath);
  if (!result.ok) {
    return <AccountLoadFailure csrfToken={result.csrfToken} nextPath={nextPath} />;
  }
  const { context } = result;

  return (
    <AccountShell
      profile={context.profile}
      csrfToken={context.csrfToken}
      title="Saved Addresses"
      description="Manage the shipping addresses saved to your Shopify customer profile."
    >
      <AddressBook
        initialAddresses={context.profile.addresses}
        csrfToken={context.csrfToken}
      />
    </AccountShell>
  );
}
