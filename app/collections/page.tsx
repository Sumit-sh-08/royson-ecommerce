import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES, img } from "@/lib/site";

export const metadata: Metadata = { title: "Collections", description: "Browse ROYSON collections: suits, shirts, pants, chinos, blazers and coats.", alternates: { canonical: "/collections" } };

export default function CollectionsIndex() {
  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-20 pt-28 md:px-8">
      <p className="text-[11px] tracking-[0.2em] text-neutral-400"><Link href="/" className="hover:underline">HOME</Link> / COLLECTIONS</p>
      <h1 className="mt-3 font-serif text-4xl md:text-5xl">Collections</h1>
      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {CATEGORIES.map((c) => (
          <Link key={c.slug} href={`/collections/${c.slug}`} className="group relative block aspect-[4/5] overflow-hidden bg-ivory">
            {c.image ? (
              <>
                <Image src={img(c.image, 900)} alt={c.label} fill sizes="(max-width:1024px) 50vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                <span className="absolute bottom-4 left-4 bg-white px-4 py-2 text-[11px] tracking-[0.18em]">{c.label.toUpperCase()}</span>
              </>
            ) : (
              <span className="absolute inset-0 flex flex-col justify-end p-5">
                <span className="font-serif text-2xl text-charcoal">{c.label}</span>
                <span className="mt-2 max-w-[28ch] text-[12px] leading-relaxed text-neutral-500">{c.blurb}</span>
              </span>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
