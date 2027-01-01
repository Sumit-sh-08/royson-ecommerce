import type { Metadata } from "next";
import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { getContactConfig } from "@/lib/contact/config";
import { createContactFormToken } from "@/lib/contact/token";
import { ContactForm } from "@/components/contact/ContactForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact ROYSON client care about sizing, an order, delivery or a return.",
  alternates: { canonical: "/contact" },
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function sanitizeOrderPrefill(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!/^[A-Za-z0-9#&/_\-\s.]{1,40}$/.test(trimmed)) return "";
  return trimmed;
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initialOrder = sanitizeOrderPrefill(firstParam(params.order));
  const config = getContactConfig();
  const info = config.publicInfo;
  const formToken =
    config.sessionSecret && (config.sendConfigured || config.devSink)
      ? createContactFormToken(config.sessionSecret)
      : null;
  // No Resend key configured: Send Message delivers via WhatsApp instead
  // (composing the enquiry into a wa.me link) so enquiries still reach the
  // shop. Adding RESEND_API_KEY automatically switches back to email.
  const whatsappFallbackUrl =
    !config.resendApiKey && info.whatsappUrl ? info.whatsappUrl : null;
  const formDisabled = !formToken && !whatsappFallbackUrl;

  const hasContactDetails =
    Boolean(info.email) ||
    Boolean(info.phone) ||
    Boolean(info.whatsappUrl) ||
    info.addressLines.length > 0 ||
    info.hoursLines.length > 0;

  return (
    <div className="min-h-screen bg-[#FBFAF7]">
      <div className="mx-auto max-w-[1180px] px-4 pb-24 pt-24 md:px-8 md:pt-28">
        <p className="text-[11px] tracking-[0.2em] text-neutral-500">
          <Link href="/" className="hover:underline">
            HOME
          </Link>{" "}
          / CONTACT
        </p>
        <div className="mt-3 max-w-2xl">
          <p className="text-[10px] tracking-[0.24em] text-neutral-500">
            CLIENT CARE
          </p>
          <h1 className="mt-3 font-serif text-4xl leading-tight text-charcoal md:text-[46px]">
            Contact
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">
            Questions about sizing, an order, delivery or a return? Send us a
            message and our client care team will reply by email.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8">
          <section className="border border-line bg-white p-6 md:p-8">
            <h2 className="font-serif text-2xl text-charcoal md:text-3xl">
              Send us a message
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              Share a few details and we&apos;ll get back to you. Fields marked
              with an asterisk are required.
            </p>
            <div className="mt-6">
              <ContactForm
                formToken={formToken}
                disabled={formDisabled}
                whatsappFallbackUrl={whatsappFallbackUrl}
                initialOrder={initialOrder}
              />
            </div>
          </section>

          <aside className="space-y-4">
            <section className="border border-line bg-white p-6 md:p-8">
              <h2 className="text-[11px] tracking-[0.2em] text-neutral-500">
                CONTACT DETAILS
              </h2>
              {hasContactDetails ? (
                <ul className="mt-5 space-y-5 text-sm text-charcoal">
                  {info.email && (
                    <li className="flex gap-3.5">
                      <Mail
                        size={17}
                        strokeWidth={1.6}
                        className="mt-0.5 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] tracking-[0.18em] text-neutral-500">
                          EMAIL
                        </p>
                        <a
                          href={`mailto:${info.email}`}
                          className="mt-1 block break-all underline decoration-line underline-offset-4 hover:text-navy"
                        >
                          {info.email}
                        </a>
                      </div>
                    </li>
                  )}
                  {info.phone && (
                    <li className="flex gap-3.5">
                      <Phone
                        size={17}
                        strokeWidth={1.6}
                        className="mt-0.5 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[10px] tracking-[0.18em] text-neutral-500">
                          PHONE
                        </p>
                        <a
                          href={`tel:${info.phone.replace(/[^\d+]/g, "")}`}
                          className="mt-1 block underline decoration-line underline-offset-4 hover:text-navy"
                        >
                          {info.phone}
                        </a>
                      </div>
                    </li>
                  )}
                  {info.whatsappUrl && (
                    <li className="flex gap-3.5">
                      <MessageCircle
                        size={17}
                        strokeWidth={1.6}
                        className="mt-0.5 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[10px] tracking-[0.18em] text-neutral-500">
                          WHATSAPP
                        </p>
                        <a
                          href={info.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block underline decoration-line underline-offset-4 hover:text-navy"
                        >
                          Chat with us on WhatsApp
                        </a>
                      </div>
                    </li>
                  )}
                  {info.addressLines.length > 0 && (
                    <li className="flex gap-3.5">
                      <MapPin
                        size={17}
                        strokeWidth={1.6}
                        className="mt-0.5 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[10px] tracking-[0.18em] text-neutral-500">
                          ADDRESS
                        </p>
                        <address className="mt-1 space-y-0.5 not-italic leading-relaxed text-neutral-700">
                          {info.addressLines.map((line, index) => (
                            <span
                              key={`address-${index}`}
                              className="block"
                            >
                              {line}
                            </span>
                          ))}
                        </address>
                      </div>
                    </li>
                  )}
                  {info.hoursLines.length > 0 && (
                    <li className="flex gap-3.5">
                      <Clock
                        size={17}
                        strokeWidth={1.6}
                        className="mt-0.5 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[10px] tracking-[0.18em] text-neutral-500">
                          HOURS
                        </p>
                        <div className="mt-1 space-y-0.5 leading-relaxed text-neutral-700">
                          {info.hoursLines.map((line, index) => (
                            <p key={`hours-${index}`}>{line}</p>
                          ))}
                        </div>
                      </div>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-neutral-500">
                  Contact details are currently unavailable. Please try again
                  soon.
                </p>
              )}
            </section>

            <section className="border border-line bg-ivory/70 p-6">
              <p className="flex items-start gap-2.5 text-sm leading-relaxed text-neutral-600">
                <ShieldCheck
                  size={17}
                  strokeWidth={1.6}
                  className="mt-0.5 shrink-0 text-neutral-500"
                  aria-hidden="true"
                />
                <span>
                  Your details are only used to respond to this enquiry. Please
                  don&apos;t include payment card details or passwords in your
                  message.
                </span>
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
