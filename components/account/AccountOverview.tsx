import Link from "next/link";
import {
  ChevronRight,
  Heart,
  MapPin,
  Package,
  Truck,
  User,
} from "lucide-react";
import { displayName, formatDate } from "@/lib/account/format";
import type { CustomerProfileDTO } from "@/types/account";

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-4 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className="text-[11px] tracking-[0.16em] text-neutral-400">
        {label.toUpperCase()}
      </dt>
      <dd className="text-sm text-charcoal sm:text-right">{children}</dd>
    </div>
  );
}

export function AccountOverview({ profile }: { profile: CustomerProfileDTO }) {
  const name = displayName(profile);
  const addressCount = profile.addresses.length;

  const links = [
    {
      href: "/account/orders",
      title: "My Orders",
      copy: "Order history, receipts and status details.",
      icon: Package,
    },
    {
      href: "/account/tracking",
      title: "Track Orders",
      copy: "Shipment updates provided by Shopify.",
      icon: Truck,
    },
    {
      href: "/account/addresses",
      title: "Saved Addresses",
      copy:
        addressCount === 0
          ? "Add a shipping address for faster checkout."
          : `${addressCount} ${addressCount === 1 ? "address" : "addresses"} saved to your profile.`,
      icon: MapPin,
    },
    {
      href: "/account/profile",
      title: "Personal Information",
      copy: "Review and update your name and profile details.",
      icon: User,
    },
    {
      href: "/wishlist",
      title: "Wishlist",
      copy: "Saved on this device only — not synced to your account.",
      icon: Heart,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="border border-line bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl text-charcoal">
              Account details
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-neutral-500">
              Your profile is managed through Shopify and stays in sync across
              your customer account.
            </p>
          </div>
          <Link
            href="/account/profile"
            className="inline-flex items-center gap-1 text-[11px] tracking-[0.16em] text-charcoal underline decoration-line underline-offset-4 transition-colors hover:text-navy"
          >
            EDIT PROFILE
          </Link>
        </div>

        <dl className="mt-6">
          <DetailRow label="Name">{name}</DetailRow>
          <DetailRow label="Email">
            {profile.email ? (
              <a
                href={`mailto:${profile.email}`}
                className="break-all underline decoration-line underline-offset-4 hover:text-navy"
              >
                {profile.email}
              </a>
            ) : (
              <span className="text-neutral-500">Not provided</span>
            )}
          </DetailRow>
          <DetailRow label="Phone">
            {profile.phoneNumber ? (
              <span>{profile.phoneNumber}</span>
            ) : (
              <span className="text-neutral-500">Not provided</span>
            )}
          </DetailRow>
          <DetailRow label="Customer since">
            {profile.createdAt ? formatDate(profile.createdAt) : "—"}
          </DetailRow>
        </dl>

        <p className="mt-4 text-[11px] leading-relaxed text-neutral-500">
          Need to change your email address or phone number? Please contact our
          client care team from the{" "}
          <Link
            href="/contact"
            className="underline underline-offset-2 hover:text-charcoal"
          >
            contact page
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="account-shortcuts">
        <h2
          id="account-shortcuts"
          className="text-[11px] tracking-[0.2em] text-neutral-400"
        >
          QUICK LINKS
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-4 border border-line bg-white p-5 transition-colors hover:border-charcoal/25 hover:bg-ivory/40"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-ivory text-charcoal">
                  <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-[14px] font-medium text-charcoal">
                      {item.title}
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-charcoal"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-neutral-500">
                    {item.copy}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
