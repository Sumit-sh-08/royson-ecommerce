"use client";
import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { site, CATEGORIES } from "@/lib/site";
import type { PublicContactInfo } from "@/lib/contact/types";

// Black footer modelled on the reference video: newsletter row on top, link
// columns, then a slim bottom bar (locale · socials · legal).
export function Footer({ contact }: { contact: PublicContactInfo }) {
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false);
  const telHref = contact.phone ? contact.phone.replace(/[^\d+]/g, "") : "";
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto max-w-[1500px] px-5 md:px-8">
        {/* Newsletter */}
        <div className="flex flex-col gap-6 border-b border-white/15 py-10 md:flex-row md:items-center md:justify-between">
          <h2 className="text-xl font-medium">Get the latest on products and styling</h2>
          {done ? (
            <p className="flex items-center gap-2 text-sm"><Check size={16} /> Thank you — you&apos;re on the list.</p>
          ) : (
            <form className="flex h-12 w-full max-w-[480px] items-center rounded bg-[#1c1c1c] px-4" onSubmit={(e) => { e.preventDefault(); if (email.includes("@")) setDone(true); }}>
              <label htmlFor="newsletter" className="sr-only">Email address</label>
              <input id="newsletter" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-white/40 focus:outline-none" />
              <button className="text-sm hover:underline hover:underline-offset-4">Subscribe</button>
            </form>
          )}
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-2 gap-10 py-12 md:grid-cols-5">
          <nav aria-label="Contact">
            <h3 className="text-[13px] font-medium">Contact</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/70">
              {contact.phone && (
                <li><a href={`tel:${telHref}`} className="hover:underline">Call:&nbsp;&nbsp;{contact.phone}</a></li>
              )}
              {contact.email && (
                <li><a href={`mailto:${contact.email}`} className="hover:underline">Email:&nbsp;&nbsp;{contact.email}</a></li>
              )}
              {contact.whatsappUrl && (
                <li><a href={contact.whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">WhatsApp</a></li>
              )}
              <li><Link href="/contact" className="hover:underline">Message us</Link></li>
            </ul>
          </nav>
          <nav aria-label="Shop By">
            <h3 className="text-[13px] font-medium">Shop By</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/70">
              <li><Link href="/collections/new-arrivals" className="hover:underline">New Arrivals</Link></li>
              {CATEGORIES.map((c) => <li key={c.slug}><Link href={`/collections/${c.slug}`} className="hover:underline">{c.label}</Link></li>)}
            </ul>
          </nav>
          <nav aria-label="Support">
            <h3 className="text-[13px] font-medium">Support</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/70">
              <li><Link href="/shipping" className="hover:underline">Shipping &amp; Delivery</Link></li>
              <li><Link href="/returns" className="hover:underline">Returns &amp; Exchanges</Link></li>
              <li><Link href="/size-guide" className="hover:underline">Perfect Fit Guide</Link></li>
              <li><Link href="/contact" className="hover:underline">Contact</Link></li>
              <li><Link href="/terms" className="hover:underline">Terms &amp; Conditions</Link></li>
            </ul>
          </nav>
          <nav aria-label="Services">
            <h3 className="text-[13px] font-medium">Services</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/70">
              <li><Link href="/size-guide" className="hover:underline">Size Guide</Link></li>
              <li><Link href="/collections/suits" className="hover:underline">Custom Suits</Link></li>
              <li><Link href="/account" className="hover:underline">My Account</Link></li>
              <li><Link href="/wishlist" className="hover:underline">Wishlist</Link></li>
            </ul>
          </nav>
          <nav aria-label="About">
            <h3 className="text-[13px] font-medium">About</h3>
            <ul className="mt-4 space-y-3 text-[13px] text-white/70">
              <li><Link href="/about" className="hover:underline">Our Story</Link></li>
              <li><Link href="/collections" className="hover:underline">Collections</Link></li>
              <li><Link href="/occasion/business-wear" className="hover:underline">Business Wear</Link></li>
              <li><Link href="/occasion/wedding-wear" className="hover:underline">Wedding Wear</Link></li>
            </ul>
          </nav>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center gap-4 border-t border-white/15 py-6 text-[12px] text-white/60 md:flex-row md:justify-between">
          <p>India&nbsp;&nbsp;|&nbsp;&nbsp;English</p>
          <div className="flex items-center gap-5 text-[11px] tracking-[0.14em]">
            {[["IG", "Instagram"], ["FB", "Facebook"], ["X", "X (Twitter)"], ["YT", "YouTube"]].map(([short, label]) => (
              <a key={label} href="#" aria-label={label} onClick={(e) => e.preventDefault()} className="hover:text-white hover:underline hover:underline-offset-4">{short}</a>
            ))}
          </div>
          <p className="flex gap-4">
            <Link href="/privacy" className="hover:underline">Privacy Statement</Link>
            <Link href="/terms" className="hover:underline">Terms &amp; Conditions</Link>
          </p>
        </div>
        <p className="pb-6 text-center text-[11px] text-white/40 md:text-left">© {new Date().getFullYear()} {site.legalName}. All rights reserved. Prices in INR. Secure checkout powered by Shopify.</p>
      </div>
    </footer>
  );
}
