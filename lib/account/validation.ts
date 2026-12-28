// Pure validation helpers for customer profile / address payloads.
// No secrets, no server-only imports: safe to import from route handlers and
// (for shared types) UI code. All checks run server-side as well as the
// lightweight client-side checks in the forms.

export type ProfileInput = { firstName: string; lastName: string };

export type AddressInput = {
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
};

export type ValidationFailure = {
  ok: false;
  field: string;
  message: string;
};

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’\-]*$/u;

function fail(field: string, message: string): ValidationFailure {
  return { ok: false, field, message };
}

function readString(
  raw: Record<string, unknown>,
  key: string,
): { ok: true; value: string } | { ok: false } {
  const value = raw[key];
  if (value === undefined || value === null) return { ok: true, value: "" };
  if (typeof value !== "string") return { ok: false };
  const trimmed = value.trim();
  if (CONTROL_CHARS.test(trimmed)) return { ok: false };
  return { ok: true, value: trimmed };
}

export function validateProfileInput(
  raw: Record<string, unknown>,
): { ok: true; value: ProfileInput } | ValidationFailure {
  const first = readString(raw, "firstName");
  if (!first.ok) return fail("firstName", "Enter a valid first name.");
  if (!first.value) return fail("firstName", "First name is required.");
  if (first.value.length > 60 || !NAME_RE.test(first.value)) {
    return fail(
      "firstName",
      "Enter a valid first name (letters only, up to 60 characters).",
    );
  }

  const last = readString(raw, "lastName");
  if (!last.ok) return fail("lastName", "Enter a valid last name.");
  if (last.value.length > 60 || (last.value && !NAME_RE.test(last.value))) {
    return fail(
      "lastName",
      "Enter a valid last name (letters only, up to 60 characters).",
    );
  }

  return { ok: true, value: { firstName: first.value, lastName: last.value } };
}

export function validateAddressInput(
  raw: Record<string, unknown>,
): { ok: true; value: AddressInput } | ValidationFailure {
  const keys: (keyof AddressInput)[] = [
    "firstName",
    "lastName",
    "company",
    "address1",
    "address2",
    "city",
    "zoneCode",
    "zip",
    "countryCode",
    "phoneNumber",
  ];
  const values = {} as AddressInput;
  for (const key of keys) {
    const result = readString(raw, key);
    if (!result.ok) {
      return fail(key, "Contains invalid characters.");
    }
    values[key] = result.value;
  }

  if (!values.firstName) {
    return fail("firstName", "First name is required.");
  }
  if (values.firstName.length > 60 || !NAME_RE.test(values.firstName)) {
    return fail("firstName", "Enter a valid first name.");
  }
  if (
    values.lastName.length > 60 ||
    (values.lastName && !NAME_RE.test(values.lastName))
  ) {
    return fail("lastName", "Enter a valid last name.");
  }
  if (values.company.length > 100) {
    return fail("company", "Company name is too long.");
  }
  if (!values.address1) {
    return fail("address1", "Address line 1 is required.");
  }
  if (values.address1.length > 150) {
    return fail("address1", "Address line 1 is too long.");
  }
  if (values.address2.length > 150) {
    return fail("address2", "Address line 2 is too long.");
  }
  if (!values.city) {
    return fail("city", "City is required.");
  }
  if (values.city.length > 80) {
    return fail("city", "City is too long.");
  }
  values.zoneCode = values.zoneCode.toUpperCase();
  if (
    values.zoneCode.length > 10 ||
    (values.zoneCode && !/^[A-Z0-9][A-Z0-9 .\-]*$/.test(values.zoneCode))
  ) {
    return fail("zoneCode", "Enter a valid state or province code.");
  }
  if (values.zip.length > 20) {
    return fail("zip", "Postal code is too long.");
  }
  values.countryCode = values.countryCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(values.countryCode)) {
    return fail("countryCode", "Select a country (2-letter ISO code).");
  }
  if (values.phoneNumber) {
    const digits = values.phoneNumber.replace(/\D/g, "");
    if (
      values.phoneNumber.length > 25 ||
      !/^\+[0-9()\-.\s]+$/.test(values.phoneNumber) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      return fail(
        "phoneNumber",
        "Enter a valid phone number with country code, e.g. +91 98765 43210.",
      );
    }
  }

  return { ok: true, value: values };
}

/** Strictly parse a JSON/checkbox boolean flag. */
export function parseBooleanFlag(value: unknown): boolean {
  return value === true || value === "true" || value === 1 || value === "1";
}

export function isValidEmailAddress(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (email.length < 5 || email.length > 254) return false;
  if (CONTROL_CHARS.test(email) || /\s/.test(email)) return false;
  return /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/.test(email);
}
