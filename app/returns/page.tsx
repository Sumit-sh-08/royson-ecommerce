import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";
export const metadata: Metadata = { title: "Returns & Exchanges", description: "Returns and exchanges for ROYSON orders." };
export default function Page() { return <InfoPage title="Returns & Exchanges" intro="Unworn items with tags attached can be returned or exchanged within 14 days of delivery."><h2>How to start a return</h2><p>Email us your order number from your Shopify confirmation. We&apos;ll arrange the exchange or refund to your original payment method once the item reaches us.</p><h2>Conditions</h2><p>Items must be unworn, unwashed and have tags attached. Tailored and sale items may be exchange-only — your order email confirms what applies.</p></InfoPage>; }
