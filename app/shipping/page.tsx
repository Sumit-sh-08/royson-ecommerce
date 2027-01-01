import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";
export const metadata: Metadata = { title: "Shipping & Delivery", description: "Delivery information for ROYSON orders.", alternates: { canonical: "/shipping" } };
export default function Page() { return <InfoPage title="Shipping & Delivery" intro="Shipping rates and timelines are calculated by Shopify at checkout based on your address."><h2>Delivery</h2><p>Orders ship within India via tracked courier once payment is confirmed through Shopify&apos;s secure checkout. You&apos;ll receive tracking by email from Shopify.</p><h2>Delays</h2><p>If your parcel is delayed beyond the estimate shown at checkout, contact us with your order number and we&apos;ll chase the courier.</p></InfoPage>; }
