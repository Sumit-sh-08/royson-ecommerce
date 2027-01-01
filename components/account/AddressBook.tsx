"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { COUNTRIES, countryName } from "@/lib/account/countries";
import { addressNumericId } from "@/lib/account/ids";
import { parseAccountApiError } from "@/lib/account/client";
import { StatusBadge } from "./StatusBadge";
import type { CustomerAddressDTO } from "@/types/account";

type AddressFormValues = {
  firstName: string;
  lastName: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  zoneCode: string;
  zip: string;
  countryCode: string;
  phoneNumber: string;
  makeDefault: boolean;
};

type Mode =
  | { type: "create" }
  | { type: "edit"; address: CustomerAddressDTO }
  | null;

type Status =
  | { type: "success"; message: string }
  | { type: "error"; message: string; requiresLogin?: boolean }
  | null;

const EMPTY_FORM: AddressFormValues = {
  firstName: "",
  lastName: "",
  company: "",
  address1: "",
  address2: "",
  city: "",
  zoneCode: "",
  zip: "",
  countryCode: "IN",
  phoneNumber: "",
  makeDefault: false,
};

function valuesFromAddress(address: CustomerAddressDTO): AddressFormValues {
  return {
    firstName: address.firstName,
    lastName: address.lastName,
    company: address.company,
    address1: address.address1,
    address2: address.address2,
    city: address.city,
    zoneCode: address.zoneCode || address.province,
    zip: address.zip,
    countryCode: address.countryCode || "IN",
    phoneNumber: address.phoneNumber,
    makeDefault: address.isDefault,
  };
}

function addressLines(address: CustomerAddressDTO): string[] {
  if (address.formatted.length > 0) {
    const lines = [...address.formatted];
    if (
      address.phoneNumber &&
      !lines.some((line) => line.includes(address.phoneNumber))
    ) {
      lines.push(address.phoneNumber);
    }
    return lines;
  }
  return [
    [address.firstName, address.lastName].filter(Boolean).join(" "),
    address.company,
    address.address1,
    address.address2,
    [
      address.city,
      [address.zoneCode || address.province, address.zip]
        .filter(Boolean)
        .join(" "),
    ]
      .filter(Boolean)
      .join(", "),
    address.country || countryName(address.countryCode),
    address.phoneNumber,
  ].filter((line): line is string => Boolean(line && line.trim()));
}

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-neutral-500 focus:border-navy disabled:bg-ivory/60 disabled:text-neutral-500";
const labelClass =
  "mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500";

export function AddressBook({
  initialAddresses,
  csrfToken,
}: {
  initialAddresses: CustomerAddressDTO[];
  csrfToken: string;
}) {
  const router = useRouter();
  const [addresses, setAddresses] = useState(initialAddresses);
  const [mode, setMode] = useState<Mode>(null);
  const [form, setForm] = useState<AddressFormValues>(EMPTY_FORM);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Keep local list in sync after router.refresh() delivers fresh server data.
  const [syncedInitial, setSyncedInitial] = useState(initialAddresses);
  if (initialAddresses !== syncedInitial) {
    setSyncedInitial(initialAddresses);
    setAddresses(initialAddresses);
  }

  useEffect(() => {
    if (mode) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [mode]);

  function updateField<K extends keyof AddressFormValues>(
    key: K,
    value: AddressFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setStatus(null);
    setConfirmDeleteId(null);
    setMode({ type: "create" });
  }

  function openEdit(address: CustomerAddressDTO) {
    setForm(valuesFromAddress(address));
    setStatus(null);
    setConfirmDeleteId(null);
    setMode({ type: "edit", address });
  }

  function closeForm() {
    if (busy === "saving") return;
    setMode(null);
  }

  function errorStatus(res: Response, data: unknown): Status {
    const info = parseAccountApiError(res.status, data);
    return {
      type: "error",
      message: info.message,
      requiresLogin: info.requiresLogin,
    };
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || busy) return;
    const editing = mode.type === "edit" ? mode.address : null;
    const numericId = editing ? addressNumericId(editing.id) : null;
    if (mode.type === "edit" && !numericId) {
      setStatus({
        type: "error",
        message: "This address can't be edited right now. Please refresh the page.",
      });
      return;
    }

    setBusy("saving");
    setStatus(null);

    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      company: form.company,
      address1: form.address1,
      address2: form.address2,
      city: form.city,
      zoneCode: form.zoneCode,
      zip: form.zip,
      countryCode: form.countryCode,
      phoneNumber: form.phoneNumber,
      makeDefault:
        form.makeDefault && !(editing && editing.isDefault) ? true : false,
    };

    try {
      const res = await fetch(
        mode.type === "create"
          ? "/api/account/addresses"
          : `/api/account/addresses/${numericId}`,
        {
          method: mode.type === "create" ? "POST" : "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrfToken,
          },
          body: JSON.stringify(payload),
        },
      );
      const data: unknown = await res.json().catch(() => null);
      if (res.ok) {
        const list = (data as { addresses?: CustomerAddressDTO[] } | null)
          ?.addresses;
        if (Array.isArray(list)) setAddresses(list);
        setMode(null);
        setStatus({
          type: "success",
          message:
            mode.type === "create"
              ? "Address added to your address book."
              : "Address updated.",
        });
        router.refresh();
      } else {
        setStatus(errorStatus(res, data));
      }
    } catch {
      setStatus({
        type: "error",
        message:
          "Something went wrong. Please check your connection and try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSetDefault(address: CustomerAddressDTO) {
    if (busy) return;
    const numericId = addressNumericId(address.id);
    if (!numericId) {
      setStatus({ type: "error", message: "This address is unavailable." });
      return;
    }
    setBusy(`default:${address.id}`);
    setStatus(null);
    try {
      const res = await fetch(`/api/account/addresses/${numericId}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": csrfToken,
        },
        body: JSON.stringify({ makeDefault: true }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (res.ok) {
        const list = (data as { addresses?: CustomerAddressDTO[] } | null)
          ?.addresses;
        if (Array.isArray(list)) setAddresses(list);
        setStatus({ type: "success", message: "Default address updated." });
        router.refresh();
      } else {
        setStatus(errorStatus(res, data));
      }
    } catch {
      setStatus({
        type: "error",
        message:
          "Something went wrong. Please check your connection and try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(address: CustomerAddressDTO) {
    if (busy) return;
    const numericId = addressNumericId(address.id);
    if (!numericId) {
      setStatus({ type: "error", message: "This address is unavailable." });
      return;
    }
    setBusy(`delete:${address.id}`);
    setStatus(null);
    try {
      const res = await fetch(`/api/account/addresses/${numericId}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "x-csrf-token": csrfToken },
      });
      const data: unknown = await res.json().catch(() => null);
      if (res.ok) {
        const list = (data as { addresses?: CustomerAddressDTO[] } | null)
          ?.addresses;
        if (Array.isArray(list)) setAddresses(list);
        setConfirmDeleteId(null);
        setStatus({ type: "success", message: "Address removed." });
        router.refresh();
      } else {
        setStatus(errorStatus(res, data));
      }
    } catch {
      setStatus({
        type: "error",
        message:
          "Something went wrong. Please check your connection and try again.",
      });
    } finally {
      setBusy(null);
    }
  }

  const editing = mode?.type === "edit" ? mode.address : null;
  const editDefaultSelected = Boolean(editing?.isDefault);
  const selectedCountryExists = COUNTRIES.some(
    ([code]) => code === form.countryCode,
  );

  return (
    <div className="space-y-5">
      {status && (
        <div
          role={status.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 border px-4 py-3 text-[13px] leading-relaxed ${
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
                  href="/api/auth/login?next=%2Faccount%2Faddresses"
                  className="underline underline-offset-2"
                >
                  Sign in again
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      {mode && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="scroll-mt-24 border border-line bg-white p-6 md:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl text-charcoal">
                {mode.type === "create" ? "Add a new address" : "Edit address"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                Saved securely to your Shopify customer profile.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              disabled={busy === "saving"}
              className="text-[11px] tracking-[0.14em] text-neutral-500 underline underline-offset-4 hover:text-charcoal disabled:opacity-50"
            >
              CANCEL
            </button>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="addr-first" className={labelClass}>
                FIRST NAME <span className="text-neutral-500">*</span>
              </label>
              <input
                id="addr-first"
                name="firstName"
                autoComplete="given-name"
                required
                maxLength={60}
                value={form.firstName}
                onChange={(e) => updateField("firstName", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="addr-last" className={labelClass}>
                LAST NAME
              </label>
              <input
                id="addr-last"
                name="lastName"
                autoComplete="family-name"
                maxLength={60}
                value={form.lastName}
                onChange={(e) => updateField("lastName", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="addr-company" className={labelClass}>
                COMPANY <span className="text-neutral-500">(OPTIONAL)</span>
              </label>
              <input
                id="addr-company"
                name="company"
                autoComplete="organization"
                maxLength={100}
                value={form.company}
                onChange={(e) => updateField("company", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="addr-line1" className={labelClass}>
                ADDRESS LINE 1 <span className="text-neutral-500">*</span>
              </label>
              <input
                id="addr-line1"
                name="address1"
                autoComplete="address-line1"
                required
                maxLength={150}
                value={form.address1}
                onChange={(e) => updateField("address1", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="addr-line2" className={labelClass}>
                ADDRESS LINE 2 <span className="text-neutral-500">(OPTIONAL)</span>
              </label>
              <input
                id="addr-line2"
                name="address2"
                autoComplete="address-line2"
                maxLength={150}
                value={form.address2}
                onChange={(e) => updateField("address2", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="addr-city" className={labelClass}>
                CITY <span className="text-neutral-500">*</span>
              </label>
              <input
                id="addr-city"
                name="city"
                autoComplete="address-level2"
                required
                maxLength={80}
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="addr-zone" className={labelClass}>
                STATE / PROVINCE CODE{" "}
                <span className="text-neutral-500">(OPTIONAL)</span>
              </label>
              <input
                id="addr-zone"
                name="zoneCode"
                autoComplete="address-level1"
                autoCapitalize="characters"
                maxLength={10}
                placeholder="e.g. KA, MH, DL"
                value={form.zoneCode}
                onChange={(e) => updateField("zoneCode", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="addr-zip" className={labelClass}>
                PIN / POSTAL CODE
              </label>
              <input
                id="addr-zip"
                name="zip"
                autoComplete="postal-code"
                maxLength={20}
                value={form.zip}
                onChange={(e) => updateField("zip", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="addr-country" className={labelClass}>
                COUNTRY <span className="text-neutral-500">*</span>
              </label>
              <select
                id="addr-country"
                name="countryCode"
                autoComplete="country"
                required
                value={form.countryCode}
                onChange={(e) => updateField("countryCode", e.target.value)}
                disabled={busy === "saving"}
                className={`${inputClass} appearance-none`}
              >
                {!selectedCountryExists && form.countryCode ? (
                  <option value={form.countryCode}>{form.countryCode}</option>
                ) : null}
                {COUNTRIES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="addr-phone" className={labelClass}>
                PHONE NUMBER <span className="text-neutral-500">(OPTIONAL)</span>
              </label>
              <input
                id="addr-phone"
                name="phoneNumber"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                maxLength={40}
                placeholder="+91 98765 43210"
                value={form.phoneNumber}
                onChange={(e) => updateField("phoneNumber", e.target.value)}
                disabled={busy === "saving"}
                className={inputClass}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                Include your country code, e.g. +91 98765 43210.
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <label className="flex items-start gap-3 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={editDefaultSelected ? true : form.makeDefault}
                disabled={editDefaultSelected || busy === "saving"}
                onChange={(e) => updateField("makeDefault", e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1C2836]"
              />
              <span>
                {editDefaultSelected
                  ? "This is your default address."
                  : "Set as my default address"}
                {editDefaultSelected && (
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-neutral-500">
                    To make another address your default, edit that address
                    instead.
                  </span>
                )}
              </span>
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy === "saving"}
              className="inline-flex items-center gap-2 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy === "saving" && (
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
              )}
              {busy === "saving"
                ? "SAVING…"
                : mode.type === "create"
                  ? "ADD ADDRESS"
                  : "SAVE ADDRESS"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={busy === "saving"}
              className="border border-line px-6 py-3.5 text-[11px] tracking-[0.16em] text-neutral-600 transition-colors hover:border-charcoal hover:text-charcoal disabled:opacity-50"
            >
              CANCEL
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[11px] tracking-[0.2em] text-neutral-500">
          ADDRESS BOOK ({addresses.length})
        </h2>
        {!mode && addresses.length > 0 && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 border border-charcoal px-5 py-2.5 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-white"
          >
            <Plus size={14} aria-hidden="true" />
            ADD NEW ADDRESS
          </button>
        )}
      </div>

      {addresses.length === 0 && !mode ? (
        <div className="flex flex-col items-center justify-center border border-line bg-white px-6 py-14 text-center">
          <h3 className="font-serif text-2xl text-charcoal">
            No saved addresses
          </h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-neutral-500">
            Add a shipping address to keep your checkout details ready. Your
            addresses are saved to your Shopify customer profile.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-6 inline-flex items-center gap-2 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy"
          >
            <Plus size={14} aria-hidden="true" />
            ADD AN ADDRESS
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((address) => {
            const isDefault = address.isDefault;
            const deleting = busy === `delete:${address.id}`;
            const settingDefault = busy === `default:${address.id}`;
            const anyBusy = busy !== null;
            const lines = addressLines(address);
            return (
              <article
                key={address.id}
                className="flex flex-col border border-line bg-white p-5 md:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-serif text-lg leading-snug text-charcoal">
                    {[address.firstName, address.lastName]
                      .filter(Boolean)
                      .join(" ") || "Saved address"}
                  </p>
                  {isDefault && <StatusBadge label="Default" tone="positive" />}
                </div>

                <address className="mt-3 flex-1 space-y-0.5 text-sm not-italic leading-relaxed text-neutral-700">
                  {lines.map((line, index) => (
                    <span key={`${address.id}-line-${index}`} className="block">
                      {line}
                    </span>
                  ))}
                </address>

                {confirmDeleteId === address.id ? (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="text-xs text-neutral-600">
                      Remove this address from your address book?
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDelete(address)}
                        disabled={deleting}
                        className="inline-flex items-center gap-2 bg-charcoal px-4 py-2.5 text-[10px] tracking-[0.14em] text-white transition-colors hover:bg-navy disabled:opacity-60"
                      >
                        {deleting ? "REMOVING…" : "CONFIRM REMOVE"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deleting}
                        className="border border-line px-4 py-2.5 text-[10px] tracking-[0.14em] text-neutral-600 hover:border-charcoal hover:text-charcoal disabled:opacity-50"
                      >
                        CANCEL
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 border-t border-line pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(address)}
                        disabled={anyBusy}
                        className="inline-flex items-center gap-1.5 border border-line px-3.5 py-2 text-[10px] tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal disabled:opacity-50"
                      >
                        <Pencil size={12} aria-hidden="true" />
                        EDIT
                      </button>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(address)}
                          disabled={anyBusy}
                          className="border border-line px-3.5 py-2 text-[10px] tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal disabled:opacity-50"
                        >
                          {settingDefault ? "SETTING…" : "SET AS DEFAULT"}
                        </button>
                      )}
                      {!isDefault ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(address.id)}
                          disabled={anyBusy}
                          className="ml-auto inline-flex items-center gap-1.5 px-2 py-2 text-[10px] tracking-[0.14em] text-neutral-500 transition-colors hover:text-red-900 disabled:opacity-50"
                        >
                          <Trash2 size={12} aria-hidden="true" />
                          REMOVE
                        </button>
                      ) : (
                        <span className="ml-auto text-[10px] leading-relaxed text-neutral-500">
                          Default address
                        </span>
                      )}
                    </div>
                    {isDefault && (
                      <p className="mt-2.5 text-[11px] leading-relaxed text-neutral-500">
                        To remove your default address, first set another
                        address as default.
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
