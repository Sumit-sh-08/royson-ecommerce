import type { Metadata } from "next";
import { InfoPage } from "@/components/ui/InfoPage";
import { site } from "@/lib/site";
export const metadata: Metadata = { title: "About the Brand", description: `About ${site.name} — premium menswear.`, alternates: { canonical: "/about" } };
export default function Page() { return <InfoPage title="About the Brand" intro={`${site.name} is an independent menswear label selling suits, shirts, pants, chinos, blazers and coats through Shopify.`}><h2>Our focus</h2><p>We keep the catalogue deliberately narrow: tailored and casual clothing for men, cut clean and finished properly. Just clothing, done well.</p><h2>How we sell</h2><p>Orders, payments (via our existing Shopify + Razorpay setup), shipping and returns are handled through our Shopify store. This website is its headless storefront.</p></InfoPage>; }
