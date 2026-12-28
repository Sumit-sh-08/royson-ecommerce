import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Package } from "lucide-react";
import { getAccountContext } from "@/lib/account/page-helpers";
import { AccountApiError, getOrders } from "@/lib/account/customer";
import {
  financialStatusLabel,
  formatDate,
  formatMoney,
  fulfillmentStatusLabel,
  statusTone,
} from "@/lib/account/format";
import { safeHttpUrl } from "@/lib/validation";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";
import { StatusBadge } from "@/components/account/StatusBadge";
import type { OrderSummaryDTO } from "@/types/account";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Orders",
  robots: { index: false, follow: false },
};

function OrderCard({ order }: { order: OrderSummaryDTO }) {
  const previewItems = order.lineItems.slice(0, 3);
  const remaining = order.lineItems.length - previewItems.length;
  return (
    <article className="border border-line bg-white">
      <div className="flex flex-col gap-4 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div>
          <p className="text-[10px] tracking-[0.2em] text-neutral-400">ORDER</p>
          <p className="mt-0.5 font-serif text-xl text-charcoal">
            {order.name || `#${order.number}`}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Placed {formatDate(order.processedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={financialStatusLabel(order.financialStatus)}
            tone={statusTone(order.financialStatus)}
          />
          <StatusBadge
            label={fulfillmentStatusLabel(order.fulfillmentStatus)}
            tone={statusTone(order.fulfillmentStatus)}
          />
        </div>
      </div>

      <div className="px-5 py-4 md:px-6">
        {previewItems.length > 0 ? (
          <ul className="space-y-3">
            {previewItems.map((line, index) => {
              const imageUrl = safeHttpUrl(line.imageUrl);
              return (
                <li
                  key={`${order.id}-line-${index}`}
                  className="flex items-center gap-4"
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt={line.imageAlt || line.title}
                      loading="lazy"
                      className="h-[66px] w-[52px] shrink-0 border border-line bg-ivory object-cover"
                    />
                  ) : (
                    <span className="flex h-[66px] w-[52px] shrink-0 items-center justify-center border border-line bg-ivory text-neutral-300">
                      <Package size={18} aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-charcoal">
                      {line.title || "Item"}
                    </p>
                    {line.variantTitle && (
                      <p className="mt-0.5 truncate text-xs text-neutral-500">
                        {line.variantTitle}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-neutral-500">
                      Qty {line.quantity}
                    </p>
                  </div>
                </li>
              );
            })}
            {remaining > 0 && (
              <li className="pl-[68px] text-xs text-neutral-500">
                + {remaining} more {remaining === 1 ? "item" : "items"}
              </li>
            )}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">
            Item details aren&apos;t available for this order.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] text-neutral-400">
              TOTAL
            </p>
            <p className="mt-0.5 text-base font-medium text-charcoal">
              {formatMoney(order.totalPrice)}
            </p>
          </div>
          {order.routeId ? (
            <Link
              href={`/account/orders/${order.routeId}`}
              className="inline-flex items-center gap-1.5 border border-charcoal px-5 py-2.5 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-ivory"
            >
              VIEW DETAILS
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const afterRaw = Array.isArray(params.after) ? params.after[0] : params.after;
  const after =
    typeof afterRaw === "string" && /^[A-Za-z0-9+/=_-]{1,512}$/.test(afterRaw)
      ? afterRaw
      : null;

  const result = await getAccountContext("/account/orders");
  if (!result.ok) {
    return (
      <AccountLoadFailure
        csrfToken={result.csrfToken}
        nextPath="/account/orders"
      />
    );
  }
  const { context } = result;

  let connection;
  try {
    connection = await getOrders(context.session.accessToken, {
      first: 10,
      after,
    });
  } catch (err) {
    if (err instanceof AccountApiError && err.status === 401) {
      redirect("/api/auth/login?next=%2Faccount%2Forders");
    }
    return (
      <AccountLoadFailure
        csrfToken={context.csrfToken}
        nextPath="/account/orders"
        message={
          err instanceof AccountApiError && err.status === 429
            ? "Shopify is receiving a lot of requests right now. Please try again in a moment."
            : undefined
        }
      />
    );
  }

  const orders = connection.orders;
  return (
    <AccountShell
      profile={context.profile}
      csrfToken={context.csrfToken}
      title="My Orders"
      description="Review your order history, payment status and fulfilment details."
    >
      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-line bg-white px-6 py-16 text-center">
          <Package size={30} strokeWidth={1.4} className="text-neutral-300" aria-hidden="true" />
          <h2 className="mt-4 font-serif text-2xl text-charcoal">
            No orders yet
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
            When you place an order, it will appear here with its payment and
            delivery status from Shopify.
          </p>
          <Link
            href="/collections/new-arrivals"
            className="mt-6 inline-block bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy"
          >
            EXPLORE NEW ARRIVALS
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
          {connection.pageInfo.hasNextPage && connection.pageInfo.endCursor && (
            <div className="pt-2 text-center">
              <Link
                href={`/account/orders?after=${encodeURIComponent(connection.pageInfo.endCursor)}`}
                className="inline-block border border-charcoal px-6 py-3 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-ivory"
              >
                LOAD OLDER ORDERS
              </Link>
            </div>
          )}
        </div>
      )}
    </AccountShell>
  );
}
