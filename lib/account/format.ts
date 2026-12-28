// Client-safe formatting helpers for account orders and statuses.
import type { MoneyDTO } from "@/types/account";
import { humanizeEnum } from "../validation";

const FINANCIAL_LABELS: Record<string, string> = {
  PENDING: "Payment pending",
  AUTHORIZED: "Payment authorized",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
  VOIDED: "Voided",
  EXPIRED: "Payment expired",
};

const FULFILLMENT_LABELS: Record<string, string> = {
  UNFULFILLED: "Unfulfilled",
  PARTIALLY_FULFILLED: "Partially fulfilled",
  FULFILLED: "Fulfilled",
  RESTOCKED: "Restocked",
  PENDING_FULFILLMENT: "Pending fulfillment",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  ON_HOLD: "On hold",
  SCHEDULED: "Scheduled",
};

const FULFILLMENT_OBJECT_LABELS: Record<string, string> = {
  PENDING: "Pending",
  OPEN: "Open",
  SUCCESS: "Fulfilled",
  CANCELLED: "Cancelled",
  ERROR: "Error",
  FAILURE: "Failure",
};

const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  DELIVERED: "Delivered",
  IN_TRANSIT: "In transit",
  OUT_FOR_DELIVERY: "Out for delivery",
  ATTEMPTED_DELIVERY: "Attempted delivery",
  FAILURE: "Delivery failure",
  LABEL_PRINTED: "Shipping label printed",
  LABEL_PURCHASED: "Shipping label purchased",
  LABEL_VOIDED: "Shipping label voided",
  MARKED_AS_FULFILLED: "Marked as fulfilled",
  NOT_DELIVERED: "Not delivered",
  PICKED_UP: "Picked up",
  READY_FOR_PICKUP: "Ready for pickup",
  SUBMITTED: "Submitted to carrier",
  CONFIRMED: "Confirmed",
  CARRIER_PICKED_UP: "Picked up by carrier",
  DELAYED: "Delivery delayed",
  CANCELED: "Cancelled",
  CANCELLED: "Cancelled",
  ERROR: "Delivery error",
  STALLED: "Delivery stalled",
};

const NOT_PROVIDED = "Not provided by Shopify";

export function financialStatusLabel(status: string | null | undefined): string {
  const key = (status || "").trim().toUpperCase();
  if (!key) return NOT_PROVIDED;
  return FINANCIAL_LABELS[key] ?? humanizeEnum(key);
}

export function fulfillmentStatusLabel(status: string | null | undefined): string {
  const key = (status || "").trim().toUpperCase();
  if (!key) return NOT_PROVIDED;
  return FULFILLMENT_LABELS[key] ?? humanizeEnum(key);
}

export function fulfillmentObjectStatusLabel(
  status: string | null | undefined,
): string {
  const key = (status || "").trim().toUpperCase();
  if (!key) return NOT_PROVIDED;
  return FULFILLMENT_OBJECT_LABELS[key] ?? humanizeEnum(key);
}

export function shipmentStatusLabel(status: string | null | undefined): string {
  const key = (status || "").trim().toUpperCase();
  if (!key) return NOT_PROVIDED;
  return SHIPMENT_STATUS_LABELS[key] ?? humanizeEnum(key);
}

export type StatusTone = "positive" | "neutral" | "warning";

export function statusTone(status: string | null | undefined): StatusTone {
  const key = (status || "").trim().toUpperCase();
  if (
    [
      "PAID",
      "FULFILLED",
      "PARTIALLY_FULFILLED",
      "SUCCESS",
      "DELIVERED",
      "MARKED_AS_FULFILLED",
      "PICKED_UP",
      "CONFIRMED",
    ].includes(key)
  ) {
    return "positive";
  }
  if (
    [
      "REFUNDED",
      "PARTIALLY_REFUNDED",
      "VOIDED",
      "CANCELLED",
      "CANCELED",
      "FAILURE",
      "FAILED",
      "ERROR",
      "ATTEMPTED_DELIVERY",
      "NOT_DELIVERED",
      "STALLED",
    ].includes(key)
  ) {
    return "warning";
  }
  return "neutral";
}

export function formatMoney(
  money: MoneyDTO | null | undefined,
  fallback = "—",
): string {
  if (!money) return fallback;
  const amount = Number(money.amount);
  if (!Number.isFinite(amount) || !money.currencyCode) return fallback;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: money.currencyCode,
      currencyDisplay: "narrowSymbol",
    }).format(amount);
  } catch {
    return `${money.currencyCode} ${money.amount}`;
  }
}

export function formatDate(
  value: string | null | undefined,
  includeTime = false,
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      ...(includeTime
        ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" }
        : {}),
      timeZone: "UTC",
    }).format(date);
  } catch {
    return "—";
  }
}

export function displayVariantTitle(variantTitle: string | null | undefined): string {
  const value = (variantTitle || "").trim();
  if (!value || value.toLowerCase() === "default title") return "";
  return value;
}

export function displayName(
  parts: { firstName?: string; lastName?: string; displayName?: string },
): string {
  const full = [parts.firstName, parts.lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ");
  return full || (parts.displayName || "").trim() || "Customer";
}
