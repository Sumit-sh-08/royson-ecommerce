import Image from "next/image";
import Link from "next/link";
import { MessageCircle, Truck, Ruler } from "lucide-react";
import { img } from "@/lib/site";
import { HeroScroll } from "@/components/home/HeroScroll";

export const revalidate = 60;

// Landing page modelled on the reference video: sticky hero with the
// category list scrolling up over it, full-bleed campaign imagery,
// edge-to-edge split panels with small bottom-left labels, a black
// service-links section, a store split, and a 3-column services row.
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

      {/* 2 — Split panels: Latest in Suits */}
      <section className="grid md:grid-cols-2" aria-label="Latest in Suits">
        <Panel href="/collections/suits" label="Latest in Suits" src="/images/refined-sikh-gentleman-pinstripe-suit.jpg" alt="Refined gentleman in an ivory pinstripe suit" imgClassName="object-cover object-top" />
        <Panel href="/collections/blazers" src="/images/elegant-ivory-nehru-vest.jpg" alt="Elegant ivory Nehru vest with kurta and pajama" imgClassName="object-cover object-top" />
      </section>

      {/* 3 — Full-width campaign banner */}
      <section aria-label="The Evening Edit">
        <Link href="/collections/blazers" className="group relative block h-[56svh] min-h-[360px] overflow-hidden bg-navy md:h-[88vh] md:min-h-[440px]">
          <Image src="/images/sophisticated-brown-suit-landscape.jpg" alt="Sophisticated brown suit editorial portrait" fill sizes="100vw" className="object-cover object-[62%_center] transition-transform duration-700 group-hover:scale-105" />
          <span className="absolute bottom-5 left-5 text-[15px] font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">The Evening Edit</span>
        </Link>
      </section>

      {/* 4 — Split panels: coats / shirts */}
      <section className="grid md:grid-cols-2" aria-label="Coats and shirts">
        <Panel href="/collections/coats-outerwear" label="Coats, Cut Clean" src="/images/polished-pinstripe-suit-portrait.jpg" alt="Polished pinstripe suit portrait" imgClassName="object-cover object-top" />
        <Panel href="/collections/formal-shirts" label="Formal Shirts" src="/images/elegant-man-maroon-turban.jpg" alt="Elegant man in a navy suit with maroon turban" imgClassName="object-cover object-top" />
      </section>

      {/* 5 — Black service link lines */}
      <section className="bg-black px-4 py-24 text-white md:py-32" aria-label="Services">
        <div className="mx-auto max-w-2xl space-y-14 text-center md:space-y-20">
          {([
            ["Tailored to you. Find your perfect fit.", "/size-guide"],
            ["Personal styling and fit advice, in store or online.", "/contact"],
            ["The most considered suits we make.", "/collections/suits"],
            ["Skip the guesswork with our size guide.", "/size-guide"],
            ["Alterations by our expert tailors.", "/size-guide"],
          ] as const).map(([text, href]) => (
            <Link key={text} href={href} className="block text-xl font-medium leading-snug hover:underline hover:underline-offset-4 md:text-2xl">{text}</Link>
          ))}
        </div>
      </section>

      {/* 6 — Store split */}
      <section className="grid bg-black text-white md:grid-cols-2" aria-label="Find your nearest store">
        <div className="flex flex-col justify-center px-5 py-16 md:px-16 md:py-24">
          <h2 className="text-xl font-medium">Find your nearest store</h2>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/60">Visit one of our stores for customisations, fittings &amp; styling advice.</p>
          <Link href="/contact" className="mt-5 w-fit text-[13px] underline underline-offset-4 hover:no-underline">Find store</Link>
        </div>
        <div className="relative h-[340px] overflow-hidden md:h-auto md:min-h-[420px]">
          <Image src={img("1488161628813-04466f872be2", 1400)} alt="ROYSON editorial styling — book an appointment in store" fill sizes="(max-width:768px) 100vw, 50vw" className="object-cover" />
        </div>
      </section>

      {/* 7 — Services row */}
      <section className="border-t border-white/15 bg-black text-white" aria-label="Customer services">
        <div className="mx-auto grid max-w-[1500px] gap-10 px-5 py-14 md:grid-cols-3 md:px-8">
          {([
            { Icon: MessageCircle, t: "Get personal style advice", d: "Have a style or fit question? Message us online or talk to us in store.", link: "Ask a style expert", href: "/contact" },
            { Icon: Truck, t: "Tracked delivery & easy returns", d: "Tracked shipping on every order, calculated at secure Shopify checkout.", link: "Learn more", href: "/shipping" },
            { Icon: Ruler, t: "Get your perfect fit", d: "Between sizes? Size up for tailored fits, down for relaxed fits.", link: "Learn more", href: "/size-guide" },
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
