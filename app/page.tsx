import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle, Truck, Ruler } from "lucide-react";
import { HeroScroll } from "@/components/home/HeroScroll";

export const revalidate = 60;

// Landing page: sticky hero with the category list scrolling up over it,
// full-bleed campaign imagery, edge-to-edge split panels with small
// bottom-left labels, a black numbered services section, a store split,
// and a 3-column services row.
// Panel imagery is the brand's own uploaded photography in public/images/
// (linked panels still land on the live, Shopify-backed collection pages).

function Panel({ href, label, src, alt, imgClassName = "object-cover" }: { href: string; label?: string; src: string; alt: string; imgClassName?: string }) {
  return (
    <Link href={href} className="group relative block h-[46svh] min-h-[320px] overflow-hidden bg-ivory md:h-[68vh] md:min-h-[380px]">
      <Image src={src} alt={alt} fill sizes="(max-width:768px) 100vw, 50vw" className={`${imgClassName} transition-transform duration-700 group-hover:scale-105`} />
      {label && <span className="absolute bottom-5 left-5 text-[15px] font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">{label}</span>}
    </Link>
  );
}

export default function Home() {
  return (
    <>
      {/* 1 — Sticky hero with JS scroll effect (components/home/HeroScroll) */}
      <HeroScroll />

      {/* 2 — Split panels: new season suiting */}
      <section className="grid md:grid-cols-2" aria-label="New season suiting">
        <Panel href="/collections/suits" label="New Season Suits" src="/images/refined-sikh-gentleman-pinstripe-suit.jpg" alt="Refined gentleman in an ivory pinstripe suit" imgClassName="object-cover object-top" />
        <Panel href="/collections/blazers" label="The Nehru Jacket" src="/images/elegant-ivory-nehru-vest.jpg" alt="Elegant ivory Nehru vest with kurta and pajama" imgClassName="object-cover object-top" />
      </section>

      {/* 3 — Full-width campaign banner */}
      <section aria-label="Evening tailoring">
        <Link href="/collections/blazers" className="group relative block h-[56svh] min-h-[360px] overflow-hidden bg-navy md:h-[88vh] md:min-h-[440px]">
          <Image src="/images/sophisticated-brown-suit-landscape.jpg" alt="Sophisticated brown suit editorial portrait" fill sizes="100vw" className="object-cover object-[62%_center] transition-transform duration-700 group-hover:scale-105" />
          <span className="absolute bottom-5 left-5 text-[15px] font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">Evening, Tailored</span>
        </Link>
      </section>

      {/* 4 — Split panels: coats / shirts */}
      <section className="grid md:grid-cols-2" aria-label="Coats and shirts">
        <Panel href="/collections/coats-outerwear" label="Coats, Cut Clean" src="/images/polished-pinstripe-suit-portrait.jpg" alt="Polished pinstripe suit portrait" imgClassName="object-cover object-top" />
        <Panel href="/collections/formal-shirts" label="Formal Shirts" src="/images/elegant-man-maroon-turban.jpg" alt="Elegant man in a navy suit with maroon turban" imgClassName="object-cover object-top" />
      </section>

      {/* 5 — ROYSON services: numbered serif rows on black, ROYSON's own
          layout rather than plain centred lines. */}
      <section className="bg-black px-5 py-20 text-white md:px-8 md:py-28" aria-label="Services">
        <div className="mx-auto max-w-[1280px]">
          <h2 className="font-serif text-3xl leading-tight md:text-5xl">
            Cut close. Worn with <span className="italic text-white/60">confidence.</span>
          </h2>

          <div className="mt-12">
            {([
              ["Measured for you, not off the rack.", "/size-guide"],
              ["One-to-one styling — in store or from home.", "/contact"],
              ["The suits Royson is known for.", "/collections/suits"],
              ["Between sizes? Start with our fit guide.", "/size-guide"],
              ["Tailoring & alterations, finished in-house.", "/size-guide"],
            ] as const).map(([title, href], i) => (
              <Link
                key={title}
                href={href}
                aria-label={title}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-5 border-t border-white/15 px-2 py-6 transition-colors duration-300 last:border-b hover:bg-white/5 md:grid-cols-[64px_1fr_auto] md:gap-x-8 md:px-4 md:py-7"
              >
                <span className="font-serif text-sm italic text-white/40 md:text-base">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-serif text-xl leading-snug transition-opacity duration-300 group-hover:opacity-60 md:text-[28px]">
                  {title}
                </span>
                <span className="ml-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/30 transition-colors duration-300 group-hover:border-white group-hover:bg-white group-hover:text-black md:h-12 md:w-12">
                  <ArrowUpRight size={17} strokeWidth={1.6} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6 — Store split: contact on the left, Majha artwork on the right */}
      <section className="grid bg-black text-white md:grid-cols-2" aria-label="Visit Royson">
        <div className="flex flex-col justify-center px-5 py-16 md:px-16 md:py-24">
          <h2 className="text-xl font-medium">Visit a Royson tailor shop</h2>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/60">Customisations, fittings &amp; styling advice — drop in, or message us first.</p>
          <Link href="/contact" className="mt-5 w-fit text-[13px] underline underline-offset-4 hover:no-underline">Contact us</Link>
        </div>
        <div className="relative h-[460px] overflow-hidden bg-black md:h-auto md:min-h-[640px]">
          <Image src="/images/majha-punjab-collection.jpg" alt="ROYSON Tailors — Majha, Punjab Collection artwork: Amritsar, Tarn Taran and Gurdaspur, rooted in soil, tailored for today" fill sizes="(max-width:768px) 100vw, 50vw" className="object-contain" />
        </div>
      </section>

      {/* 7 — Services row */}
      <section className="border-t border-white/15 bg-black text-white" aria-label="Customer services">
        <div className="mx-auto grid max-w-[1500px] gap-10 px-5 py-14 md:grid-cols-3 md:px-8">
          {([
            { Icon: MessageCircle, t: "Ask Royson, in person or online", d: "Fit, cloth or occasion — send us a message or drop by the shop.", link: "Message us", href: "/contact" },
            { Icon: Truck, t: "Tracked delivery & easy returns", d: "Tracked shipping on every order, calculated at secure Shopify checkout.", link: "Learn more", href: "/shipping" },
            { Icon: Ruler, t: "Between sizes?", d: "Size up for a tailored drape, down for a relaxed one — our guide walks you through it.", link: "Read the fit guide", href: "/size-guide" },
          ]).map(({ Icon, t, d, link, href }) => (
            <div key={t}>
              <Icon size={22} strokeWidth={1.5} />
              <h3 className="mt-4 text-[15px] font-medium">{t}</h3>
              <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-white/60">{d}</p>
              <Link href={href} className="mt-3 inline-block text-[13px] underline underline-offset-4 hover:no-underline">{link}</Link>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
