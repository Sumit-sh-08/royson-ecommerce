"use client";
import { useState } from "react";
import { AlertCircle, Check, Send } from "lucide-react";

type Status =
  | { type: "success"; message: string }
  | { type: "error"; message: string }
  | null;

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm text-charcoal outline-none transition-colors placeholder:text-neutral-500 focus:border-navy disabled:cursor-not-allowed disabled:bg-ivory/60 disabled:text-neutral-500";
const labelClass =
  "mb-1.5 block text-[11px] tracking-[0.16em] text-neutral-500";

function errorMessage(status: number, data: unknown): string {
  const body =
    data && typeof data === "object"
      ? (data as { error?: unknown; message?: unknown })
      : {};
  const code = typeof body.error === "string" ? body.error : "";
  const message =
    typeof body.message === "string" ? body.message.trim().slice(0, 240) : "";
  if (status === 429 || code === "rate_limited") {
    return (
      message ||
      "Too many messages have been sent. Please wait a few minutes and try again."
    );
  }
  if (code === "form_expired") {
    return (
      message ||
      "Your form session expired. Please refresh the page and try again."
    );
  }
  if (status === 503 || code === "not_configured" || code === "service_unavailable") {
    return (
      message ||
      "The contact form is temporarily unavailable. Please try again in a moment."
    );
  }
  if (code === "invalid_input" && message) return message;
  return (
    message ||
    "We couldn't send your message right now. Please try again in a moment."
  );
}

export function ContactForm({
  formToken,
  disabled,
  whatsappFallbackUrl = null,
  initialOrder = "",
}: {
  formToken: string | null;
  disabled: boolean;
  /** When set (no Resend key configured), Send Message opens WhatsApp with
   * the enquiry prefilled instead of posting to the email endpoint. */
  whatsappFallbackUrl?: string | null;
  initialOrder?: string;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const blocked = disabled || (!formToken && !whatsappFallbackUrl);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || blocked) return;

    if (whatsappFallbackUrl) {
      const name = fullName.trim();
      const mail = email.trim();
      const subj = subject.trim();
      const msg = message.trim();
      const invalid = !name
        ? "Please enter your full name."
        : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)
          ? "Please enter a valid email address."
          : !subj
            ? "Please enter a subject."
            : msg.length < 10
              ? "Please enter a message of at least 10 characters."
              : null;
      if (invalid) {
        setStatus({ type: "error", message: invalid });
        return;
      }
      const lines = [
        `Hello ROYSON, I'm ${name}.`,
        `Subject: ${subj}`,
        "",
        msg,
        "",
        `Email: ${mail}`,
        ...(phone.trim() ? [`Phone: ${phone.trim()}`] : []),
        ...(orderNumber.trim() ? [`Order number: ${orderNumber.trim()}`] : []),
      ];
      window.open(
        `${whatsappFallbackUrl}?text=${encodeURIComponent(lines.join("\n"))}`,
        "_blank",
        "noopener,noreferrer",
      );
      setStatus({
        type: "success",
        message:
          "Opening WhatsApp — press send there to deliver your message to ROYSON.",
      });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          subject,
          orderNumber,
          message,
          website,
          formToken,
        }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (res.ok) {
        setFullName("");
        setEmail("");
        setPhone("");
        setSubject("");
        setOrderNumber("");
        setMessage("");
        setWebsite("");
        setStatus({
          type: "success",
          message:
            "Thank you — your message has been sent. We'll reply to your email address.",
        });
      } else {
        setStatus({ type: "error", message: errorMessage(res.status, data) });
      }
    } catch {
      setStatus({
        type: "error",
        message:
          "We couldn't send your message. Please check your connection and try again.",
      });
    } finally {
      setSending(false);
    }
  }

  if (status?.type === "success") {
    return (
      <div
        role="status"
        className="border border-navy/15 bg-navy/[0.04] p-6 md:p-8"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-navy/20 bg-white text-navy">
          <Check size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="mt-4 font-serif text-2xl text-charcoal">
          {whatsappFallbackUrl ? "Opening WhatsApp" : "Message sent"}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-600">
          {status.message}
        </p>
        <button
          type="button"
          onClick={() => setStatus(null)}
          className="mt-6 border border-charcoal px-6 py-3 text-[11px] tracking-[0.16em] text-charcoal transition-colors hover:bg-ivory"
        >
          SEND ANOTHER MESSAGE
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {blocked && (
        <div
          role="note"
          className="flex items-start gap-2.5 border border-line bg-ivory/70 px-4 py-3 text-[13px] leading-relaxed text-neutral-600"
        >
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0 text-neutral-500"
            aria-hidden="true"
          />
          <span>
            The contact form isn&apos;t available right now. Please try again
            later.
          </span>
        </div>
      )}

      {/* Honeypot field — hidden from real users and assistive technology. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-[9999px] top-auto h-px w-px overflow-hidden"
      >
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={labelClass}>
            FULL NAME <span className="text-neutral-500">*</span>
          </label>
          <input
            id="contact-name"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            maxLength={100}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={blocked || sending}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="contact-email" className={labelClass}>
            EMAIL ADDRESS <span className="text-neutral-500">*</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={blocked || sending}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="contact-phone" className={labelClass}>
            PHONE NUMBER <span className="text-neutral-500">(OPTIONAL)</span>
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={40}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={blocked || sending}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="contact-order" className={labelClass}>
            ORDER NUMBER <span className="text-neutral-500">(OPTIONAL)</span>
          </label>
          <input
            id="contact-order"
            name="orderNumber"
            type="text"
            maxLength={40}
            placeholder="e.g. #1001"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            disabled={blocked || sending}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-subject" className={labelClass}>
          SUBJECT <span className="text-neutral-500">*</span>
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          required
          maxLength={150}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={blocked || sending}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="contact-message" className={labelClass}>
          MESSAGE <span className="text-neutral-500">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          maxLength={5000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={blocked || sending}
          className={`${inputClass} resize-y`}
        />
        <p className="mt-1.5 text-[11px] text-neutral-500">
          Please don&apos;t include payment card details or passwords.
        </p>
      </div>

      {status?.type === "error" && (
        <p
          role="alert"
          className="flex items-start gap-2.5 border border-red-900/15 bg-red-50 px-4 py-3 text-[13px] leading-relaxed text-red-900"
        >
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{status.message}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={blocked || sending}
          className="inline-flex items-center gap-2 bg-charcoal px-7 py-3.5 text-[11px] tracking-[0.18em] text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sending ? (
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          ) : (
            <Send size={14} aria-hidden="true" />
          )}
          {sending ? "SENDING…" : "SEND MESSAGE"}
        </button>
        <p className="text-[11px] leading-relaxed text-neutral-500">
          We&apos;ll reply to the email address you provide.
        </p>
      </div>
    </form>
  );
}
