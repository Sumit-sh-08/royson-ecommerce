import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { getPublicContactInfo } from "@/lib/contact/config";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawerGate } from "@/components/cart/CartDrawerGate";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — Premium Menswear`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { title: `${site.name} — Premium Menswear`, description: site.description, type: "website", images: [{ url: `${site.url}/images/formal-sikh-man-plaid-suit.jpg` }] },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const contact = getPublicContactInfo();
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body>
        <StoreProvider>
          <Header />
          <main>{children}</main>
          <Footer contact={contact} />
          <CartDrawerGate />
        </StoreProvider>
      </body>
    </html>
  );
}
