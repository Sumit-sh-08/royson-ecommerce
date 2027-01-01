import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";
export const metadata: Metadata = { title: "Privacy Policy", description: "Privacy policy for ROYSON.", alternates: { canonical: "/privacy" } };
export default function Page() { return <InfoPage title="Privacy Policy"><h2>What we collect</h2><p>When you order through Shopify checkout we receive your name, address, email and order details. This website stores your bag and wishlist in your browser only.</p><h2>Payments</h2><p>Card and UPI payments are processed by Shopify and its configured payment providers (including Razorpay). We never see or store card numbers.</p><h2>Your rights</h2><p>Email us to access, correct or delete your personal data.</p></InfoPage>; }
