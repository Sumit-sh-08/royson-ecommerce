"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  Package,
  Truck,
  MapPin,
  Heart,
  LogOut,
} from "lucide-react";

const ITEMS = [
  { href: "/account", label: "Overview", icon: User, exact: true },
  { href: "/account/orders", label: "My Orders", icon: Package, exact: false },
  { href: "/account/tracking", label: "Track Orders", icon: Truck, exact: false },
  { href: "/account/profile", label: "Personal Information", icon: User, exact: false },
  { href: "/account/addresses", label: "Saved Addresses", icon: MapPin, exact: false },
  { href: "/wishlist", label: "Wishlist", icon: Heart, exact: false },
] as const;

export function AccountNav({ csrfToken }: { csrfToken: string }) {
  const pathname = usePathname();

  const isActive = (href: string, exact: boolean) => {
    if (href === "/wishlist") return false;
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Account navigation"
      className="flex overflow-x-auto lg:flex-col lg:overflow-visible"
    >
      {ITEMS.map((item) => {
        const active = isActive(item.href, item.exact);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex shrink-0 items-center gap-2.5 whitespace-nowrap px-4 py-3 text-[13px] transition-colors lg:px-5 lg:py-3.5 ${
              active
                ? "bg-ivory/80 font-medium text-charcoal"
                : "text-neutral-500 hover:bg-ivory/60 hover:text-charcoal"
            }`}
          >
            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {item.label}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-navy lg:inset-y-0 lg:bottom-auto lg:left-0 lg:right-auto lg:h-auto lg:w-0.5"
              />
            )}
          </Link>
        );
      })}
      <form
        method="post"
        action="/api/auth/logout"
        className="shrink-0 border-l border-line lg:border-l-0 lg:border-t"
      >
        <input type="hidden" name="csrf" value={csrfToken} />
        <button
          type="submit"
          className="flex w-full items-center gap-2.5 whitespace-nowrap px-4 py-3 text-left text-[13px] text-neutral-500 transition-colors hover:bg-ivory/60 hover:text-charcoal lg:px-5 lg:py-3.5"
        >
          <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
          Sign out
        </button>
      </form>
    </nav>
  );
}
