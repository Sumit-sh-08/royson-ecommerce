import { ExternalLink, Truck } from "lucide-react";
import {
  formatDate,
  fulfillmentObjectStatusLabel,
  shipmentStatusLabel,
  statusTone,
} from "@/lib/account/format";
import { safeHttpUrl } from "@/lib/validation";
import { StatusBadge } from "./StatusBadge";
import type { FulfillmentDTO } from "@/types/account";

export function FulfillmentDetails({
  fulfillments,
}: {
  fulfillments: FulfillmentDTO[];
}) {
  if (fulfillments.length === 0) {
    return (
      <div className="flex items-start gap-3 border border-line bg-ivory/50 p-4 text-sm leading-relaxed text-neutral-600">
        <Truck
          size={17}
          strokeWidth={1.6}
          className="mt-0.5 shrink-0 text-neutral-400"
          aria-hidden="true"
        />
        <p>
          Shopify hasn&apos;t provided fulfilment or tracking details for this
          order yet. When the shipment is updated, tracking information will
          appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {fulfillments.map((fulfillment, index) => {
        const shipmentStatus = fulfillment.latestShipmentStatus;
        const estimated = fulfillment.estimatedDeliveryAt;
        return (
          <div
            key={fulfillment.id || `fulfillment-${index}`}
            className="border border-line bg-white p-4 md:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={fulfillmentObjectStatusLabel(fulfillment.status)}
                  tone={statusTone(fulfillment.status)}
                />
                {shipmentStatus && (
                  <StatusBadge
                    label={shipmentStatusLabel(shipmentStatus)}
                    tone={statusTone(shipmentStatus)}
                  />
                )}
              </div>
              {fulfillment.createdAt && (
                <p className="text-[11px] text-neutral-500">
                  Updated {formatDate(fulfillment.createdAt, true)}
                </p>
              )}
            </div>

            {fulfillment.items.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm text-charcoal">
                {fulfillment.items.map((item, itemIndex) => (
                  <li
                    key={`${fulfillment.id}-item-${itemIndex}`}
                    className="flex items-baseline justify-between gap-4"
                  >
                    <span>
                      {item.title || "Item"}
                      {item.variantTitle &&
                        item.variantTitle.toLowerCase() !== "default title" && (
                          <span className="text-neutral-500">
                            {" "}
                            · {item.variantTitle}
                          </span>
                        )}
                    </span>
                    <span className="shrink-0 text-xs text-neutral-500">
                      Qty {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
              {estimated && !Number.isNaN(new Date(estimated).getTime()) && (
                <div>
                  <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                    ESTIMATED DELIVERY
                  </dt>
                  <dd className="mt-1 text-charcoal">
                    {formatDate(estimated)}
                    <span className="block text-[11px] text-neutral-500">
                      Provided by Shopify
                    </span>
                  </dd>
                </div>
              )}
              {fulfillment.tracking.length > 0 ? (
                fulfillment.tracking.map((tracking, trackingIndex) => {
                  const trackingUrl = safeHttpUrl(tracking.url);
                  return (
                    <div key={`${fulfillment.id}-tracking-${trackingIndex}`}>
                      <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                        TRACKING
                      </dt>
                      <dd className="mt-1 space-y-1 text-charcoal">
                        <span className="block text-[13px]">
                          {tracking.company || "Carrier not provided"}
                        </span>
                        {tracking.number ? (
                          <span className="block break-all font-mono text-[12px] text-neutral-700">
                            {tracking.number}
                          </span>
                        ) : (
                          <span className="block text-[12px] text-neutral-500">
                            Tracking number not provided by Shopify
                          </span>
                        )}
                        {trackingUrl && (
                          <a
                            href={trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-navy underline decoration-navy/30 underline-offset-4 hover:decoration-navy"
                          >
                            Track shipment
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </dd>
                    </div>
                  );
                })
              ) : (
                <div>
                  <dt className="text-[10px] tracking-[0.16em] text-neutral-400">
                    TRACKING
                  </dt>
                  <dd className="mt-1 text-[13px] text-neutral-500">
                    No tracking details have been provided by Shopify yet.
                  </dd>
                </div>
              )}
            </dl>
          </div>
        );
      })}
    </div>
  );
}
