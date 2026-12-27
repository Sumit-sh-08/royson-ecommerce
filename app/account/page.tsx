"use client";
import { useState } from "react";
import { Lock, User } from "lucide-react";
import { InfoPage } from "@/components/ui/InfoPage";

export default function AccountPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [sent, setSent] = useState(false);
  return (
    <InfoPage title="My Account" intro="Accounts are powered by Shopify Customer Account API. Connect your store's Customer Accounts (see README § Shopify) and this page switches to live sign-in, order history and addresses — no fake auth is simulated here.">
      <div className="mx-auto max-w-md border border-line p-6 md:p-8" style={{ marginTop: 8 }}>
        <div className="flex border-b border-line" role="tablist" aria-label="Account">
          {(["login", "register"] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`flex-1 py-3 text-[12px] tracking-[0.16em] ${mode === m ? "border-b-2 border-charcoal" : "text-neutral-400"}`}>{m === "login" ? "SIGN IN" : "REGISTER"}</button>)}
        </div>
        {sent ? (
          <p className="py-8 text-center text-sm text-neutral-600">If Shopify Customer Accounts are connected, a secure sign-in link will be sent to your email.</p>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
            {mode === "register" && <Field id="name" label="Full name" autoComplete="name" />}
            <Field id="email" label="Email" type="email" autoComplete="email" required />
            <Field id="password" label="Password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
            <button className="flex w-full items-center justify-center gap-2 bg-charcoal py-3.5 text-[12px] tracking-[0.2em] text-white"><Lock size={14} /> {mode === "login" ? "SIGN IN VIA SHOPIFY" : "CREATE ACCOUNT VIA SHOPIFY"}</button>
            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-neutral-400"><User size={12} /> Demo preview only — connect Shopify Customer Accounts to go live.</p>
          </form>
        )}
      </div>
    </InfoPage>
  );
}
function Field({ id, label, type = "text", autoComplete, required }: { id: string; label: string; type?: string; autoComplete?: string; required?: boolean }) {
  return <div><label htmlFor={id} className="mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500">{label.toUpperCase()}</label>
    <input id={id} name={id} type={type} autoComplete={autoComplete} required={required} className="w-full border border-line px-3 py-2.5 text-sm" /></div>;
}
