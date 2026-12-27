import Link from "next/link";
export function InfoPage({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-32 md:px-8">
      <p className="text-[11px] tracking-[0.2em] text-neutral-400"><Link href="/" className="hover:underline">HOME</Link> / {title.toUpperCase()}</p>
      <h1 className="mt-3 font-serif text-4xl md:text-5xl">{title}</h1>
      {intro && <p className="mt-4 text-[15px] leading-relaxed text-neutral-600">{intro}</p>}
      <div className="mt-8 space-y-5 text-[15px] leading-relaxed text-neutral-700 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:text-charcoal [&_h2]:pt-4">{children}</div>
    </div>
  );
}
