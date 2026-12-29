"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/lib/site";

// Exact sticky-hero behaviour:
// - The hero image stays pinned (CSS sticky, 100dvh) while the category
//   list travels up over it, 1:1 with scroll. Only "New Arrivals" is visible
//   at first (bottom-left); each next category enters from the bottom; all
//   eight move as one continuous list.
// - Travel distance is measured from the rendered list (not hardcoded):
//   enough that the last category ends exactly 68px above the hero bottom,
//   which is also where the sticky pin releases and the whole hero scrolls
//   away to reveal the next section. No extra scroll space, jump or delay.
// - A black overlay fades 0% -> 20% over the pinned phase (and reverses on
//   scroll-up). No zoom, parallax, snapping or per-item animation.
// - Without JS (or with prefers-reduced-motion) the list simply rests at
//   the bottom of a 100dvh hero, fully visible.

const FINAL_BOTTOM_PX = 68; // last category rests 68px above the hero bottom
const MAX_OVERLAY_OPACITY = 0.2;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// New Arrivals first, then the approved collections in their fixed order —
// exactly the eight specified categories, linked to their Shopify collections.
const HERO_CATEGORIES = [
  { slug: "new-arrivals", label: "New Arrivals" },
  ...CATEGORIES.map((c) => ({ slug: c.slug, label: c.label })),
];

export function HeroScroll() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const travelRef = useRef(0);

  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const list = listRef.current;
    if (!section || !list) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let ticking = false;

    const update = () => {
      ticking = false;
      const travel = travelRef.current;
      const scrolled = -section.getBoundingClientRect().top;
      const p = travel > 0 ? Math.min(1, Math.max(0, scrolled / travel)) : 0;
      list.style.transform = `translateY(${((1 - p) * travel).toFixed(2)}px)`;
      if (overlayRef.current) {
        overlayRef.current.style.opacity = (
          MAX_OVERLAY_OPACITY * p
        ).toFixed(3);
      }
    };

    const measure = () => {
      const first = list.children[0] as HTMLElement | undefined;
      const second = list.children[1] as HTMLElement | undefined;
      if (!first) return;
      const listHeight = list.offsetHeight;
      const firstHeight = first.offsetHeight;
      // Space below the first item when it rests at the fold: exactly one
      // row gap, so the second category starts just below the viewport
      // (only New Arrivals visible) with no clipping of its text.
      const gap = second
        ? second.offsetTop - first.offsetTop - firstHeight
        : 0;
      const initialBottom = Math.max(0, gap);
      // Distance the list must rise so the last category lands 68px above
      // the hero bottom — also the exact pinned scroll distance.
      const travel = Math.max(
        0,
        listHeight - firstHeight + FINAL_BOTTOM_PX - initialBottom,
      );
      travelRef.current = travel;
      section.style.height = `calc(100dvh + ${travel}px)`;
      update();
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        raf = requestAnimationFrame(update);
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative h-dvh bg-navy"
      aria-label="Campaign"
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-[linear-gradient(#eadfc9,#e0d0b4)]">
        {/* Mobile: image starts below the fixed header so the model's head
            never sits behind the ROYSON TAILORS heading; desktop full-bleed. */}
        <div className="absolute inset-x-0 bottom-0 top-16 md:inset-0">
          <Image
            src="/images/formal-sikh-man-plaid-suit.jpg"
            alt="Formal gentleman in a beige plaid suit with a green turban"
            fill
            priority
            sizes="100vw"
            className="object-cover object-top"
          />
        </div>
        {/* Scroll-driven black overlay, 0% -> 20% (reverses on scroll up). */}
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black opacity-0"
        />
        {/* Top gradient kept for navbar legibility over the image. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[42dvh] bg-gradient-to-b from-black/35 via-black/10 to-transparent"
        />
        <nav aria-label="Categories" className="absolute inset-0">
          <ul
            ref={listRef}
            className="hero-category-list absolute bottom-[68px] left-0 flex max-w-full flex-col gap-4 px-5 will-change-transform md:px-8"
          >
            {HERO_CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/collections/${c.slug}`}
                  className="hero-banner-link block font-medium transition-opacity duration-200 hover:opacity-60"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
