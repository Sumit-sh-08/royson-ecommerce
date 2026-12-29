import Link from "next/link";
import {
  AlertCircle,
  Check,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
} from "lucide-react";

const ERROR_MESSAGES: Record<string, string> = {
  not_configured:
    "Online account sign-in isn't available yet. Please check back soon.",
  auth_unavailable:
    "Online account sign-in is temporarily unavailable. Please try again in a moment.",
  invalid_email: "Enter a valid email address to continue.",
  invalid_state:
    "Your sign-in session expired or couldn't be verified. Please try again.",
  auth_expired:
    "Your sign-in session expired before it completed. Please try again.",
  auth_required: "Please sign in to continue.",
  invalid_callback:
    "We couldn't verify that sign-in response. Please try again.",
  auth_failed: "We couldn't complete your sign-in. Please try again.",
  cancelled: "Sign-in was cancelled. You can try again whenever you're ready.",
  access_denied:
    "Sign-in was cancelled or declined. You can try again whenever you're ready.",
  session_expired: "Your session expired. Please sign in again to continue.",
  service_unavailable:
    "Sign-in is temporarily unavailable. Please try again in a moment.",
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H24v8h11.3C33.7 33.9 29.3 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l5.7-5.7C33.6 5.1 29.1 3.5 24 3.5 12.7 3.5 3.5 12.7 3.5 24S12.7 44.5 24 44.5c11 0 20.5-8 20.5-20.5 0-1.4-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.1 8.1 2.9l5.7-5.7C33.6 5.1 29.1 3.5 24 3.5 16.3 3.5 9.7 7.4 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44.5c5 0 9.5-1.6 13-4.6l-6-5.1c-2 1.4-4.5 2.2-7 2.2-5.3 0-9.7-3.1-11.3-8l-6.5 5C9.6 40.6 16.3 44.5 24 44.5z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H24v8h11.3c-.8 2.4-2.3 4.3-4.3 5.5l6 5.1c3.5-3.2 6.5-8 6.5-15.6 0-1.4-.1-2.4-.4-3z"
      />
    </svg>
  );
}

const BENEFITS = [
  {
    icon: Package,
    title: "Orders & delivery",
    copy: "Review order history and track fulfilment in one place.",
  },
  {
    icon: MapPin,
    title: "Saved addresses",
    copy: "Keep shipping details ready for a smoother checkout.",
  },
  {
    icon: Heart,
    title: "Your wishlist",
    copy: "Saved pieces remain on this device, ready when you return.",
  },
];

export function AccountLogin({
  configured,
  error,
  next,
  loggedOut,
}: {
  configured: boolean;
  error: string | null;
  next: string;
  loggedOut: boolean;
}) {
  const errorMessage = error
    ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.auth_failed)
    : null;
  // When not configured, the grey "not available" panel below is the single
  // notice — showing the red error too would duplicate the same message.
  const visibleError = configured ? errorMessage : null;
  const loginHref = `/api/auth/login?next=${encodeURIComponent(next)}`;

  return (
    <div className="min-h-screen bg-[#FBFAF7]">
      <div className="mx-auto max-w-[1180px] px-4 pb-24 pt-24 md:px-8 md:pt-28">
        <p className="text-[11px] tracking-[0.2em] text-neutral-400">
          <Link href="/" className="hover:underline">
            HOME
          </Link>{" "}
          / ACCOUNT
        </p>

        <div className="mt-6 grid overflow-hidden border border-line bg-white lg:grid-cols-[1.05fr_1fr]">
          <div className="relative hidden flex-col justify-between border-r border-line bg-ivory p-10 lg:flex xl:p-12">
            <div>
              <p className="text-[10px] tracking-[0.24em] text-neutral-500">
                ROYSON ACCOUNT
              </p>
              <h1 className="mt-4 font-serif text-[42px] leading-[1.08] text-charcoal">
                Your wardrobe,
                <br />
                considered.
              </h1>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-neutral-600">
                Sign in to view your orders, follow deliveries and manage your
                details — securely through Shopify.
              </p>
              <ul className="mt-10 space-y-5">
                {BENEFITS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex gap-3.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-charcoal/10 bg-white text-charcoal">
                        <Icon size={15} strokeWidth={1.6} aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-medium text-charcoal">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-neutral-500">
                          {item.copy}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className="mt-10 text-[11px] leading-relaxed text-neutral-500">
              Wishlist items are stored on this device only and are not synced
              to your account.
            </p>
          </div>

          <div className="p-6 sm:p-10 md:p-12">
            <p className="text-[10px] tracking-[0.24em] text-neutral-400 lg:hidden">
              ROYSON ACCOUNT
            </p>
            <h2 className="mt-2 font-serif text-3xl text-charcoal md:text-[34px]">
              Welcome back
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              Sign in to your account to continue.
            </p>

            <div className="mt-6 space-y-3">
              {loggedOut && (
                <p
                  role="status"
                  className="flex items-start gap-2.5 border border-navy/15 bg-navy/[0.04] px-4 py-3 text-[13px] leading-relaxed text-navy"
                >
                  <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  You have been signed out securely.
                </p>
              )}
              {visibleError && (
                <p
                  role="alert"
                  className="flex items-start gap-2.5 border border-red-900/15 bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-900"
                >
                  <AlertCircle
                    size={16}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  {visibleError}
                </p>
              )}
            </div>

            {configured ? (
              <div className="mt-7">
                <a
                  href={loginHref}
                  className="flex w-full items-center justify-center gap-3 border border-charcoal/80 bg-white px-5 py-3.5 text-[12px] font-medium tracking-[0.14em] text-charcoal transition-colors hover:bg-ivory"
                >
                  <GoogleIcon />
                  CONTINUE WITH GOOGLE
                </a>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-neutral-500">
                  Opens Shopify&apos;s secure sign-in, where you can choose
                  Google.
                </p>

                <div className="my-6 flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-line" />
                  <span className="text-[10px] tracking-[0.2em] text-neutral-400">
                    OR
                  </span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <form action="/api/auth/login" method="get" className="space-y-4">
                  <input type="hidden" name="next" value={next} />
                  <div>
                    <label
                      htmlFor="login-email"
                      className="mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500"
                    >
                      EMAIL ADDRESS
                    </label>
                    <input
                      id="login-email"
                      name="login_hint"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      spellCheck={false}
                      placeholder="you@example.com"
                      aria-describedby="login-email-help"
                      className="w-full border border-line bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-neutral-400 focus:border-navy"
                    />
                    <p
                      id="login-email-help"
                      className="mt-2 text-[11px] leading-relaxed text-neutral-500"
                    >
                      Continue on Shopify&apos;s secure sign-in screen to
                      receive a one-time email code or use your existing
                      customer account.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center bg-charcoal px-5 py-3.5 text-[12px] tracking-[0.18em] text-white transition-colors hover:bg-navy"
                  >
                    CONTINUE WITH EMAIL
                  </button>
                </form>
              </div>
            ) : (
              <div className="mt-7 border border-line bg-ivory/60 p-5 text-sm leading-relaxed text-neutral-600">
                Online account sign-in is not available yet. Please check back
                shortly.
              </div>
            )}

            <p className="mt-7 flex items-start gap-2 text-[11px] leading-relaxed text-neutral-500">
              <ShieldCheck
                size={14}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              Sign-in is hosted securely by Shopify. ROYSON never sees or stores
              your password.
            </p>
            <p className="mt-5 text-[11px] leading-relaxed text-neutral-400">
              By continuing you agree to our{" "}
              <Link href="/terms" className="underline underline-offset-2 hover:text-charcoal">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-charcoal">
                Privacy Statement
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
