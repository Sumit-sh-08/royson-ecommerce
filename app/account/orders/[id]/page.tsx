import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ExternalLink, Package } from "lucide-react";
import { getAccountContext } from "@/lib/account/page-helpers";
import { AccountApiError, getOrder } from "@/lib/account/customer";
import {
  displayVariantTitle,
  financialStatusLabel,
  formatDate,
  formatMoney,
  fulfillmentStatusLabel,
  statusTone,
} from "@/lib/account/format";
import { safeHttpUrl } from "@/lib/validation";
import { AccountShell } from "@/components/account/AccountShell";
import { AccountLoadFailure } from "@/components/account/AccountLoadFailure";
import { FulfillmentDetails } from "@/components/account/FulfillmentDetails";
import { StatusBadge } from "@/components/account/StatusBadge";
import type { CustomerAddressDTO } from "@/types/account";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Details",
  robots: { index: false, follow: false },
};

function AddressLines({ address }: { address: CustomerAddressDTO }) {
  const lines =
    address.formatted.length > 0
      ? [...address.formatted]
      : [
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
          address.country,
        ].filter((line) => Boolean(line && line.trim()));
  if (
    address.phoneNumber &&
    !lines.some((line) => line.includes(address.phoneNumber))
  ) {
    lines.push(address.phoneNumber);
  }
  if (lines.length === 0) {
    return <p className="text-sm text-neutral-500">Not provided</p>;
  }
  return (
    <address className="text-sm not-italic leading-relaxed text-neutral-700">
      {lines.map((line, index) => (
        <span key={`${line}-${index}`} className="block">
          {line}
        </span>
      ))}
    </address>
  );
}

function SummaryBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-line bg-white p-5 md:p-6">
      <h2 className="text-[11px] tracking-[0.2em] text-neutral-400">
        {title.toUpperCase()}
      </h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d{1,20}$/.test(id)) notFound();

  const nextPath = `/account/orders/${id}`;
  const result = await getAccountContext(nextPath);
  if (!result.ok) {
    return <AccountLoadFailure csrfToken={result.csrfToken} nextPath={nextPath} />;
  }
  const { context } = result;

  let order;
  try {
    order = await getOrder(context.session.accessToken, id);
  } catch (err) {
    if (err instanceof AccountApiError) {
      if (err.status === 404) notFound();
      if (err.status === 401) {
        redirect(`/api/auth/login?next=${encodeURIComponent(nextPath)}`);
      }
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
  if (!order) notFound();

  const statusPageUrl = safeHttpUrl(order.statusPageUrl);
  const contactHref = order.name
    ? `/contact?order=${encodeURIComponent(order.name)}`
    : "/contact";
  const orderTitle = order.name ? `Order ${order.name}` : "Order details";

  return (
    <AccountShell
      profile={context.profile}
      csrfToken={context.csrfToken}
      title={orderTitle}
      description={`Placed ${formatDate(order.processedAt)}`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-[12px] text-neutral-500 transition-colors hover:text-charcoal"
          >
            <ChevronLeft size={15} aria-hidden="true" />
            Back to orders
          </Link>
          {statusPageUrl && (
            <a
              href={statusPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] text-navy underline decoration-navy/30 underline-offset-4 hover:decoration-navy"
            >
              View order status
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}
        </div>

        <section className="border border-line bg-white p-5 md:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[10px] tracking-[0.2em] text-neutral-400">
                ORDER NUMBER
              </p>
              <p className="mt-1 font-serif text-2xl text-charcoal">
                {order.name || `#${order.number}`}
              </p>
              {order.confirmationNumber && (
                <p className="mt-1 text-xs text-neutral-500">
                  Confirmation {order.confirmationNumber}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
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
          <dl className="mt-5 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                ORDER DATE
              </dt>
              <dd className="mt-1 text-charcoal">
                {formatDate(order.processedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                PAYMENT STATUS
              </dt>
              <dd className="mt-1 text-charcoal">
                {financialStatusLabel(order.financialStatus)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                TOTAL
              </dt>
              <dd className="mt-1 font-medium text-charcoal">
                {formatMoney(order.totalPrice)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="border border-line bg-white">
          <div className="border-b border-line px-5 py-4 md:px-6">
            <h2 className="text-[11px] tracking-[0.2em] text-neutral-400">
              ITEMS ({order.lineItems.reduce((sum, item) => sum + item.quantity, 0)})
            </h2>
          </div>
          {order.lineItems.length === 0 ? (
            <p className="px-5 py-6 text-sm text-neutral-500 md:px-6">
              Item details aren&apos;t available for this order.
            </p>
          ) : (
            <ul className="divide-y divide-line px-5 md:px-6">
              {order.lineItems.map((line, index) => {
                const imageUrl = safeHttpUrl(line.imageUrl);
                const variant = displayVariantTitle(line.variantTitle);
                return (
                  <li
                    key={`${order.id}-item-${index}`}
                    className="flex gap-4 py-5"
                  >
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt={line.imageAlt || line.title}
                        loading="lazy"
                        className="h-[92px] w-[72px] shrink-0 border border-line bg-ivory object-cover"
                      />
                    ) : (
                      <span className="flex h-[92px] w-[72px] shrink-0 items-center justify-center border border-line bg-ivory text-neutral-300">
                        <Package size={20} aria-hidden="true" />
                      </span>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-charcoal">
                          {line.title || "Item"}
                        </p>
                        {variant && (
                          <p className="mt-0.5 text-xs text-neutral-500">
                            {variant}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-neutral-500">
                          Qty {line.quantity}
                        </p>
                      </div>
                      {line.totalPrice && (
                        <p className="shrink-0 text-sm text-charcoal sm:text-right">
                          {formatMoney(line.totalPrice)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <dl className="space-y-2 border-t border-line px-5 py-5 text-sm md:px-6">
            <div className="flex justify-between gap-4 text-neutral-600">
              <dt>Subtotal</dt>
              <dd>{formatMoney(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-neutral-600">
              <dt>Shipping</dt>
              <dd>{formatMoney(order.totalShipping)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-neutral-600">
              <dt>Tax</dt>
              <dd>{formatMoney(order.totalTax)}</dd>
            </div>
            {order.totalRefunded && Number(order.totalRefunded.amount) > 0 && (
              <div className="flex justify-between gap-4 text-neutral-600">
                <dt>Refunded</dt>
                <dd>−{formatMoney(order.totalRefunded)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-base font-medium text-charcoal">
              <dt>Total</dt>
              <dd>{formatMoney(order.totalPrice)}</dd>
            </div>
          </dl>
        </section>

        <SummaryBlock title="Fulfilment & tracking">
          <FulfillmentDetails fulfillments={order.fulfillments} />
        </SummaryBlock>

        {(order.shippingAddress || order.billingAddress) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {order.shippingAddress && (
              <SummaryBlock title="Shipping address">
                <AddressLines address={order.shippingAddress} />
              </SummaryBlock>
            )}
            {order.billingAddress && (
              <SummaryBlock title="Billing address">
                <AddressLines address={order.billingAddress} />
              </SummaryBlock>
            )}
          </div>
        )}

        <div className="flex flex-col items-start justify-between gap-3 border border-line bg-ivory/60 px-5 py-4 text-sm sm:flex-row sm:items-center">
          <p className="text-neutral-600">
            Need help with this order? Include your order number when you get
            in touch.
          </p>
          <Link
            href={contactHref}
            className="shrink-0 text-[11px] tracking-[0.16em] text-charcoal underline decoration-charcoal/30 underline-offset-4 hover:decoration-charcoal"
          >
            CONTACT US
          </Link>
        </div>
      </div>
    </AccountShell>
  );
}
