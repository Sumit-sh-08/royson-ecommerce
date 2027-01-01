import type { Metadata } from "next";
import { ProperSizeGuide } from "@/components/size-guide/ProperSizeGuide";
import { getPublicContactInfo } from "@/lib/contact/config";

export const metadata: Metadata = {
  title: "Size Guide",
  description: "ROYSON size guide for suits, shirts, pants and chinos.",
  alternates: { canonical: "/size-guide" },
};

export default function Page() {
  const contact = getPublicContactInfo();
  return (
    <section className="mx-auto max-w-4xl px-5 pb-24 pt-28 md:pt-32" aria-label="Size guide">
      <p className="text-[11px] font-medium tracking-[0.24em] text-neutral-500">
        ROYSON SIZE GUIDE
      </p>
      <h1 className="mt-3 font-serif text-4xl text-charcoal md:text-5xl">
        Find your size
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-600">
        Measurements are garment measurements in centimetres — switch the
        toggle in the table to see inches. Between sizes? Size up for
        tailored fits, down for relaxed fits.
      </p>
      <div className="mt-10">
        <ProperSizeGuide whatsappUrl={contact.whatsappUrl} businessEmail={contact.email} />
      </div>
    </section>
  );
}
