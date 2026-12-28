import Link from "next/link";
import { AlertCircle } from "lucide-react";

export function AccountErrorState({
  title = "We couldn't load this page",
  message = "The account service is temporarily unavailable. Please try again in a moment.",
  retryHref = "/account",
}: {
  title?: string;
  message?: string;
  retryHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-line bg-white px-6 py-16 text-center">
      <AlertCircle size={28} strokeWidth={1.5} className="text-neutral-400" aria-hidden="true" />
      <h2 className="mt-4 font-serif text-2xl">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href={retryHref}
          className="border border-charcoal px-6 py-3 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-ivory"
        >
          TRY AGAIN
        </Link>
        <Link
          href="/account"
          className="px-3 py-3 text-[11px] tracking-[0.16em] text-neutral-500 underline underline-offset-4 hover:text-charcoal"
        >
          BACK TO ACCOUNT
        </Link>
      </div>
    </div>
  );
}
