import Link from "next/link";
import { AlertCircle, LogIn, RefreshCw } from "lucide-react";

/**
 * Friendly fallback shown inside the account area when Shopify's Customer
 * Account API cannot be reached or rejects a session. Gives the customer a
 * retry, a fresh sign-in and a way to clear the local session.
 */
export function AccountLoadFailure({
  csrfToken,
  nextPath = "/account",
  title = "We couldn't load your account",
  message = "The account service is temporarily unavailable. Please try again in a moment.",
}: {
  csrfToken: string;
  nextPath?: string;
  title?: string;
  message?: string;
}) {
  const loginHref = `/api/auth/login?next=${encodeURIComponent(nextPath)}`;
  return (
    <div className="min-h-screen bg-[#FBFAF7]">
      <div className="mx-auto max-w-xl px-4 pb-24 pt-28 md:px-8 md:pt-32">
        <p className="text-[11px] tracking-[0.2em] text-neutral-500">
          <Link href="/" className="hover:underline">
            HOME
          </Link>{" "}
          / ACCOUNT
        </p>
        <div className="mt-6 border border-line bg-white p-8 text-center">
          <AlertCircle
            size={28}
            strokeWidth={1.5}
            className="mx-auto text-neutral-500"
            aria-hidden="true"
          />
          <h1 className="mt-4 font-serif text-3xl text-charcoal">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-500">
            {message}
          </p>
          <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link
              href={nextPath}
              className="inline-flex w-full items-center justify-center gap-2 border border-charcoal px-6 py-3 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-ivory sm:w-auto"
            >
              <RefreshCw size={14} aria-hidden="true" />
              TRY AGAIN
            </Link>
            <Link
              href={loginHref}
              className="inline-flex w-full items-center justify-center gap-2 bg-charcoal px-6 py-3 text-[11px] tracking-[0.16em] text-white transition-colors hover:bg-navy sm:w-auto"
            >
              <LogIn size={14} aria-hidden="true" />
              SIGN IN AGAIN
            </Link>
          </div>
          <form method="post" action="/api/auth/logout" className="mt-4">
            <input type="hidden" name="csrf" value={csrfToken} />
            <button
              type="submit"
              className="text-[11px] tracking-[0.12em] text-neutral-500 underline underline-offset-4 hover:text-charcoal"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
