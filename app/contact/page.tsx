"use client";
import { useState } from "react";
import { Check, Send } from "lucide-react";
import { InfoPage } from "@/components/ui/InfoPage";
import { site } from "@/lib/site";
export default function Page() {
  const [sent, setSent] = useState(false);
  return <InfoPage title="Contact" intro="Questions about sizing, an order, or a return? Reach us below — we reply within one business day.">
    <p>Email: <a className="underline" href={`mailto:${site.email}`}>{site.email}</a><br />Phone: {site.phone}</p>
    {sent ? <p className="flex items-center gap-2 border border-line p-4 text-sm"><Check size={16} /> Thank you — we&apos;ll reply by email shortly.</p> : (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
        <div><label htmlFor="c-name" className="mb-1.5 block text-[11px] tracking-[0.16em]">NAME</label><input id="c-name" required className="w-full border border-line px-3 py-2.5" /></div>
        <div><label htmlFor="c-email" className="mb-1.5 block text-[11px] tracking-[0.16em]">EMAIL</label><input id="c-email" type="email" required className="w-full border border-line px-3 py-2.5" /></div>
        <div><label htmlFor="c-msg" className="mb-1.5 block text-[11px] tracking-[0.16em]">MESSAGE</label><textarea id="c-msg" required rows={5} className="w-full border border-line px-3 py-2.5" /></div>
        <button className="flex items-center gap-2 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white"><Send size={14} /> SEND MESSAGE</button>
      </form>)}
  </InfoPage>;
}
