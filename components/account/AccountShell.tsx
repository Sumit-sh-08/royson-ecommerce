import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { AccountNav } from "./AccountNav";
import { displayName } from "@/lib/account/format";
import type { CustomerProfileDTO } from "@/types/account";

export function AccountShell({
  profile,
  csrfToken,
  title,
  description,
  children,
}: {
  profile: CustomerProfileDTO;
  csrfToken: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const name = displayName(profile);
  return (
    <div className="min-h-screen bg-[#FBFAF7]">
      <div className="mx-auto max-w-[1280px] px-4 pb-24 pt-24 md:px-8 md:pt-28">
        <p className="text-[11px] tracking-[0.2em] text-neutral-500">
          <Link href="/" className="hover:underline">
            HOME
          </Link>{" "}
          / ACCOUNT
        </p>
        <div className="mt-3 max-w-2xl">
          <h1 className="font-serif text-4xl leading-tight md:text-[44px]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              {description}
            </p>
          )}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <div className="border border-line bg-white">
              <div className="border-b border-line px-5 py-5">
                <p className="text-[10px] tracking-[0.22em] text-neutral-500">
                  SIGNED IN AS
                </p>
                <p className="mt-1 truncate font-serif text-xl text-charcoal">
                  {name}
                </p>
                {profile.email && (
                  <p className="mt-0.5 truncate text-xs text-neutral-500">
                    {profile.email}
                  </p>
                )}
              </div>
              <AccountNav csrfToken={csrfToken} />
            </div>
            <div className="mt-4 hidden border border-line bg-white p-5 lg:block">
              <p className="flex items-center gap-2 text-[12px] font-medium tracking-[0.08em] text-charcoal">
                <HelpCircle size={15} strokeWidth={1.75} aria-hidden="true" />
                Need assistance?
              </p>
              <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                Questions about an order or a delivery? Our client care team
                can help.
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-block text-xs text-charcoal underline underline-offset-4 hover:text-navy"
              >
                Contact us
              </Link>
            </div>
          </aside>

          <section className="min-w-0">{children}</section>
        </div>
      </div>
    </div>
  );
}
