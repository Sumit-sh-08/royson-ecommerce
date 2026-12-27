import Link from "next/link";
export default function NotFound() {
  return <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 pt-16 text-center">
    <p className="font-serif text-7xl text-stone-warm">404</p>
    <h1 className="mt-3 font-serif text-3xl">This page has walked away.</h1>
    <p className="mt-3 text-sm text-neutral-500">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
    <Link href="/" className="mt-7 bg-charcoal px-8 py-3.5 text-[11px] tracking-[0.18em] text-white">BACK TO HOMEPAGE</Link>
  </div>;
}
