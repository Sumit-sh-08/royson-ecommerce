"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/lib/site";

// Sticky hero with a JS-driven scroll effect (works in every browser, unlike
// CSS scroll-timeline animations): the image stays pinned and unchanged
// while the large category list travels up over it as the user scrolls,
// then the next section slides over — as in the reference video.
export function HeroScroll() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let ticking = false;
    const update = () => {
      ticking = false;
      const s = sectionRef.current;
      if (!s) return;
      const total = s.offsetHeight - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -s.getBoundingClientRect().top / total)) : 0;
      if (listRef.current) {
        listRef.current.style.transform = `translateY(calc(70% - ${p * 90}px))`;
      }
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; raf = requestAnimationFrame(update); }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative h-[185svh] bg-navy" aria-label="Campaign">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0">
          <Image src="/images/formal-sikh-man-plaid-suit.jpg" alt="Formal gentleman in a beige plaid suit with a green turban" fill priority sizes="100vw" className="object-cover object-top" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-[42svh] bg-gradient-to-b from-black/35 via-black/10 to-transparent" />
      </div>
      <nav aria-label="Categories" className="relative z-10 -mt-[100svh] flex h-[100svh] items-end">
        <ul ref={listRef} style={{ transform: "translateY(70%)" }} className="space-y-4 px-5 pb-12 will-change-transform md:px-8">
          <li><Link href="/collections/new-arrivals" className="hero-banner-link font-medium [text-shadow:0_1px_10px_rgba(0,0,0,0.5)] hover:underline hover:underline-offset-4">New Arrivals</Link></li>
          {CATEGORIES.map((c) => (
            <li key={c.slug}><Link href={`/collections/${c.slug}`} className="hero-banner-link font-medium [text-shadow:0_1px_10px_rgba(0,0,0,0.5)] hover:underline hover:underline-offset-4">{c.label}</Link></li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
