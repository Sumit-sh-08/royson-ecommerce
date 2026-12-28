"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check } from "lucide-react";
import { parseAccountApiError } from "@/lib/account/client";

type Status =
  | { type: "success"; message: string }
  | { type: "error"; message: string; requiresLogin?: boolean }
  | null;

export function ProfileForm({
  initial,
  csrfToken,
}: {
  initial: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
  };
  csrfToken: string;
}) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    if (!trimmedFirst) {
      setStatus({ type: "error", message: "First name is required." });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": csrfToken,
        },
        body: JSON.stringify({
          firstName: trimmedFirst,
          lastName: trimmedLast,
        }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (res.ok) {
        const saved = data as
          | {
              ok?: boolean;
              profile?: { firstName?: string; lastName?: string };
            }
          | null;
        if (saved?.profile?.firstName !== undefined) {
          setFirstName(saved.profile.firstName);
        }
        if (saved?.profile?.lastName !== undefined) {
          setLastName(saved.profile.lastName);
        }
        setStatus({ type: "success", message: "Your details have been saved." });
        router.refresh();
      } else {
        const info = parseAccountApiError(res.status, data);
        setStatus({
          type: "error",
          message: info.message,
          requiresLogin: info.requiresLogin,
        });
      }
    } catch {
      setStatus({
        type: "error",
        message:
          "Something went wrong. Please check your connection and try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full border border-line bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-neutral-400 focus:border-navy disabled:bg-ivory/60 disabled:text-neutral-500";

  return (
    <form
      onSubmit={onSubmit}
      className="border border-line bg-white p-6 md:p-8"
      noValidate
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-first-name"
            className="mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500"
          >
            FIRST NAME
          </label>
          <input
            id="profile-first-name"
            name="firstName"
            type="text"
            autoComplete="given-name"
            required
            maxLength={60}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            disabled={saving}
            className={inputClass}
          />
        </div>
        <div>
          <label
            htmlFor="profile-last-name"
            className="mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500"
          >
            LAST NAME
          </label>
          <input
            id="profile-last-name"
            name="lastName"
            type="text"
            autoComplete="family-name"
            maxLength={60}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            disabled={saving}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <h2 className="text-[11px] tracking-[0.2em] text-neutral-400">
          SIGN-IN & CONTACT DETAILS
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          Your email address and phone number are managed by your Shopify
          customer profile and can&apos;t be edited here.
        </p>
        <dl className="mt-4 space-y-4">
          <div>
            <dt className="text-[11px] tracking-[0.16em] text-neutral-500">
              EMAIL ADDRESS
            </dt>
            <dd className="mt-1.5 border border-line bg-ivory/50 px-4 py-3 text-sm text-charcoal">
              {initial.email || "Not provided"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] tracking-[0.16em] text-neutral-500">
              PHONE NUMBER
            </dt>
            <dd className="mt-1.5 border border-line bg-ivory/50 px-4 py-3 text-sm text-charcoal">
              {initial.phoneNumber || "Not provided"}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-neutral-500">
          Need to update your email or phone?{" "}
          <Link
            href="/contact"
            className="underline underline-offset-2 hover:text-charcoal"
          >
            Contact client care
          </Link>
          .
        </p>
      </div>

      {status && (
        <div
          role={status.type === "error" ? "alert" : "status"}
          className={`mt-6 flex items-start gap-2.5 border px-4 py-3 text-[13px] leading-relaxed ${
            status.type === "success"
              ? "border-navy/15 bg-navy/[0.04] text-navy"
              : "border-red-900/15 bg-red-50 text-red-900"
          }`}
        >
          {status.type === "success" ? (
            <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>
            {status.message}
            {status.type === "error" && status.requiresLogin && (
              <>
                {" "}
                <Link
                  href="/api/auth/login?next=%2Faccount%2Fprofile"
                  className="underline underline-offset-2"
                >
                  Sign in again
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving && (
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}
          {saving ? "SAVING…" : "SAVE CHANGES"}
        </button>
        <p className="text-[11px] text-neutral-500">
          Changes are saved to your Shopify customer profile.
        </p>
      </div>
    </form>
  );
}
