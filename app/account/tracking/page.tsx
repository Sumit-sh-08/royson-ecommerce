import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Truck } from "lucide-react";
import { getAccountContext } from "@/lib/account/page-helpers";
import { AccountApiError, getTrackingOrders } from "@/lib/account/customer";
import {
  financialStatusLabel,
  formatDate,
  formatMoney,
  fulfillmentStatusLabel,
  statusTone,
} from "@/lib/account/format";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";
import { FulfillmentDetails } from "@/components/account/FulfillmentDetails";
import { StatusBadge } from "@/components/account/StatusBadge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Track Orders",
  robots: { index: false, follow: false },
};

export default async function TrackingPage() {
  const nextPath = "/account/tracking";
  const result = await getAccountContext(nextPath);
  if (!result.ok) {
    return <AccountLoadFailure csrfToken={result.csrfToken} nextPath={nextPath} />;
  }
  const { context } = result;

  let orders;
  try {
    orders = await getTrackingOrders(context.session.accessToken, 15);
  } catch (err) {
    if (err instanceof AccountApiError && err.status === 401) {
      redirect("/api/auth/login?next=%2Faccount%2Ftracking");
    }
    return (
      <AccountLoadFailure
        csrfToken={context.csrfToken}
        nextPath={nextPath}
        message={
          err instanceof AccountApiError && err.status === 429
            ? "Shopify is receiving a lot of requests right now. Please try again in a moment."
            : undefined
        }
      />
    );
  }

  return (
    <AccountShell
      profile={context.profile}
      csrfToken={context.csrfToken}
      title="Track Orders"
      description="Delivery updates appear here whenever Shopify provides tracking details for your orders."
    >
      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-line bg-white px-6 py-16 text-center">
          <Truck size={30} strokeWidth={1.4} className="text-neutral-300" aria-hidden="true" />
          <h2 className="mt-4 font-serif text-2xl text-charcoal">
            Nothing to track yet
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
            Once you place an order and Shopify provides shipment details, its
            status and tracking information will appear here.
          </p>
          <Link
            href="/collections/new-arrivals"
            className="mt-6 inline-block bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy"
          >
            EXPLORE NEW ARRIVALS
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <article key={order.id} className="border border-line bg-white">
              <div className="flex flex-col gap-4 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
                <div>
                  <p className="text-[10px] tracking-[0.2em] text-neutral-500">
                    ORDER
                  </p>
                  <p className="mt-0.5 font-serif text-xl text-charcoal">
                    {order.name || `#${order.number}`}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Placed {formatDate(order.processedAt)}
                    {order.totalPrice
                      ? ` · ${formatMoney(order.totalPrice)}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={fulfillmentStatusLabel(order.fulfillmentStatus)}
                    tone={statusTone(order.fulfillmentStatus)}
                  />
                  <StatusBadge
                    label={financialStatusLabel(order.financialStatus)}
                    tone={statusTone(order.financialStatus)}
                  />
                </div>
              </div>

              <div className="px-5 py-5 md:px-6">
                <FulfillmentDetails fulfillments={order.fulfillments} />
              </div>

              {order.routeId && (
                <div className="flex justify-end border-t border-line px-5 py-3.5 md:px-6">
                  <Link
                    href={`/account/orders/${order.routeId}`}
                    className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.16em] text-charcoal underline decoration-line underline-offset-4 transition-colors hover:text-navy"
                  >
                    VIEW ORDER DETAILS
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
