import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";
export const metadata: Metadata = { title: "Terms & Conditions", description: "Terms and conditions for ROYSON.", alternates: { canonical: "/terms" } };
export default function Page() { return <InfoPage title="Terms & Conditions"><h2>Orders & pricing</h2><p>Prices are in INR and may change without notice. Shopify is the authoritative source for price, availability and discounts at checkout.</p><h2>Checkout & payment</h2><p>Checkout is handled securely by Shopify; payment providers configured in Shopify (including Razorpay) process your payment. Orders are confirmed by email from Shopify.</p><h2>Returns</h2><p>See <a className="underline" href="/returns">Returns &amp; Exchanges</a>.</p></InfoPage>; }
