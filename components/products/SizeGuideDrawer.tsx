"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Info, Mail, MessageCircle, X } from "lucide-react";
import { inr, type Product } from "@/types/commerce";
import {
  chartForProduct,
  intlFor,
  measurementInfo,
  parseSizeNum,
  ukUsFor,
} from "@/lib/size-guide/chart";

type Props = {
  open: boolean;
  onClose: () => void;
  product: Product;
  color: string;
  selectedSize: string;
  onSelectSize: (size: string) => void;
  onAddToBag: () => void;
  whatsappUrl?: string | null;
  businessEmail?: string | null;
};

const isLong = (label: string) => /^\d+\s*(L|Long)$/i.test(label.trim());

function fmt(v: number, unit: "cm" | "in"): string {
  const n = unit === "cm" ? v : v / 2.54;
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function SizeGuideDrawer({
  open,
  onClose,
  product,
  color,
  selectedSize,
  onSelectSize,
  onAddToBag,
  whatsappUrl = null,
  businessEmail = null,
}: Props) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const convScrollRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{ x: number; left: number } | null>(null);

  const chart = useMemo(() => chartForProduct(product), [product]);
  const variantFor = (size: string) =>
    product.variants.find((v) => v.color === color && v.size === size);
  const selectedVariant = selectedSize ? variantFor(selectedSize) : undefined;
  const canBuy = Boolean(selectedVariant?.available);
  const price = selectedVariant?.price ?? product.price;

  const regular = chart.sizes.filter((s) => !isLong(s));
  const long = chart.sizes.filter((s) => isLong(s));
  const groups: { label: string | null; sizes: string[] }[] =
    long.length > 0
      ? [
          { label: "Regular", sizes: regular },
          { label: "Long", sizes: long },
        ]
      : [{ label: null, sizes: regular }];

  // Lock background scroll, Escape handling, initial focus.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (guideOpen) setGuideOpen(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, guideOpen, onClose]);

  // Reset to the size-selection panel whenever the drawer reopens
  // (render-phase state adjustment, per React docs pattern).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setGuideOpen(false);
      setInfoKey(null);
    }
  }

  const openGuide = () => {
    setGuideOpen(true);
    setChartLoading(true);
    window.setTimeout(() => setChartLoading(false), 350);
  };

  const scrollTableBy = (dx: number) =>
    tableScrollRef.current?.scrollBy({ left: dx, behavior: "smooth" });
  const scrollConvBy = (dx: number) =>
    convScrollRef.current?.scrollBy({ left: dx, behavior: "smooth" });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tableScrollRef.current;
    if (!el || e.button !== 0) return;
    // Let clicks on the unit toggle / info buttons land — capturing the
    // pointer here would steal their click and the toggle would never fire.
    if ((e.target as Element).closest("button, a")) return;
    dragRef.current = { x: e.clientX, left: el.scrollLeft };
    el.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tableScrollRef.current;
    if (!el || !dragRef.current) return;
    el.scrollLeft = dragRef.current.left - (e.clientX - dragRef.current.x);
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const fitTitle = !product.fit
    ? "Tailored fit"
    : /fit/i.test(product.fit)
      ? product.fit
      : `${product.fit} fit`;
  const infoMeasure = infoKey
    ? chart.measurements.find((m) => m.key === infoKey)
    : null;
  const info = infoMeasure ? measurementInfo(infoMeasure.key, infoMeasure.name) : null;

  const sizeButton = (size: string) => {
    const v = variantFor(size);
    const disabled = !v || !v.available;
    const active = selectedSize === size;
    return (
      <div key={size} className="flex items-center gap-2">
        <span className="w-9 shrink-0 text-right text-[11px] text-neutral-500">
          {intlFor(size, chart.groups)}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelectSize(size)}
          aria-pressed={active}
          aria-label={`Size ${size}${disabled ? " (unavailable)" : ""}`}
          className={`h-11 flex-1 rounded-[5px] border text-sm transition-colors ${
            active
              ? "border-charcoal bg-charcoal text-white"
              : disabled
                ? "cursor-not-allowed border-line bg-white text-neutral-300 line-through"
                : "border-line bg-white text-[#222222] hover:border-charcoal"
          }`}
        >
          {size}
        </button>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/40"
            aria-hidden="true"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-y-0 right-0 z-[71] flex w-[min(560px,100vw)] flex-col overflow-hidden bg-[#F5F5F5] text-[#222222]"
            role="dialog"
            aria-modal="true"
            aria-label={`Size selection for ${product.title}`}
          >
            {/* — Panel 1: size selection — */}
            <div className="flex h-full flex-col">
              <div className="relative flex h-16 shrink-0 items-center justify-center px-5">
                <button
                  type="button"
                  onClick={openGuide}
                  className="text-sm text-[#222222] underline underline-offset-4 hover:no-underline"
                >
                  View size guide
                </button>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close size selection"
                  className="absolute right-4 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-300 bg-white text-[#222222] transition-colors hover:border-charcoal"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 pb-6">
                {groups.map((g) => (
                  <div key={g.label ?? "sizes"} className="mt-4">
                    {g.label && (
                      <p className="mb-3 text-center text-[12px] font-medium tracking-[0.14em] text-[#222222]">
                        {g.label}
                      </p>
                    )}
                    <div className="space-y-2">
                      {g.sizes.map(sizeButton)}
                    </div>
                  </div>
                ))}
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={openGuide}
                    className="text-sm text-[#222222] underline underline-offset-4 hover:no-underline"
                  >
                    View size guide
                  </button>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-4 border-t border-[#EAEAEA] bg-white px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-base font-medium text-[#222222]">{inr(price)}</p>
                  <p className="truncate text-[11px] text-[#777777]">
                    {selectedSize && selectedVariant?.available
                      ? "In stock — ships from India"
                      : selectedSize
                        ? "This size is sold out"
                        : "Select a size"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={onAddToBag}
                  className="ml-auto flex-1 bg-charcoal py-3.5 text-[12px] tracking-[0.18em] text-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-500"
                >
                  ADD TO BAG
                </button>
              </div>
            </div>

            {/* — Panel 2: size chart — */}
            <motion.div
              initial={false}
              animate={{ x: guideOpen ? 0 : "100%" }}
              transition={{ type: "tween", duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
              aria-hidden={!guideOpen}
              className={`absolute inset-0 flex flex-col bg-white ${
                guideOpen ? "pointer-events-auto" : "pointer-events-none"
              }`}
            >
              <div className="relative flex h-16 shrink-0 items-center justify-center border-b border-[#EAEAEA] px-5">
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Back to size selection"
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-2 text-[#222222]"
                >
                  <ChevronLeft size={22} strokeWidth={1.5} />
                </button>
                <h2 className="text-[15px] font-medium text-[#222222]">Size chart</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close size guide"
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-[#222222]"
                >
                  <X size={20} strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {chartLoading ? (
                  <div className="px-5 py-16" role="status" aria-label="Loading size chart">
                    <div className="mx-auto h-[3px] w-24 overflow-hidden rounded-full bg-neutral-200">
                      <div className="h-full w-1/3 animate-pulse bg-charcoal" />
                    </div>
                  </div>
                ) : (
                  <div className="px-5 py-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#222222]">{fitTitle}</p>
                        <p className="mt-0.5 text-sm text-[#777777]">{chart.title}</p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => scrollTableBy(-320)}
                          aria-label="Scroll sizes back"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-[#222222] transition-colors hover:border-charcoal"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollTableBy(320)}
                          aria-label="Scroll sizes forward"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-[#222222] transition-colors hover:border-charcoal"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Measurement table: frozen first column, horizontal scroll */}
                    <div
                      ref={tableScrollRef}
                      className="no-scrollbar mt-6 cursor-grab touch-pan-y overflow-x-auto active:cursor-grabbing"
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      onPointerLeave={endDrag}
                    >
                      <table className="w-full min-w-[620px] border-separate border-spacing-0 bg-white">
                        <colgroup>
                          <col className="w-[30%]" />
                          {chart.sizes.map((s) => (
                            <col key={s} />
                          ))}
                        </colgroup>
                        <thead>
                          <tr>
                            <th className="sticky left-0 z-20 border-b border-[#EAEAEA] bg-white p-3 text-left align-top shadow-[10px_0_12px_-10px_rgba(0,0,0,0.25)]">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={unit === "in"}
                                aria-label="Toggle centimetres and inches"
                                onClick={() => setUnit(unit === "cm" ? "in" : "cm")}
                                className={`relative flex h-7 w-14 items-center rounded-full px-1 transition-colors duration-300 ${
                                  unit === "in" ? "bg-[#222222]" : "bg-neutral-200"
                                }`}
                              >
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-[8px] font-semibold text-[#222222] shadow transition-transform duration-300 ${
                                    unit === "in" ? "translate-x-7" : "translate-x-0"
                                  }`}
                                >
                                  {unit}
                                </span>
                              </button>
                            </th>
                            {chart.sizes.map((s, i) => (
                              <th
                                key={s}
                                className={`border-b border-[#EAEAEA] p-3 text-center align-top ${
                                  i % 2 === 1 ? "bg-[#F8F8F8]" : "bg-white"
                                }`}
                              >
                                <span className="block text-[13px] font-semibold text-[#222222]">{s}</span>
                                <span className="mt-0.5 block text-[10px] font-normal text-[#777777]">
                                  {intlFor(s, chart.groups)}
                                </span>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {chart.measurements.map((m) => (
                            <Fragment key={m.key}>
                              <tr className="h-[56px]">
                                <td className="sticky left-0 z-10 border-b border-[#EAEAEA] bg-white p-3 shadow-[10px_0_12px_-10px_rgba(0,0,0,0.25)]">
                                  <span className="flex items-center gap-1.5 text-[13px] text-[#222222]">
                                    <button
                                      type="button"
                                      onClick={() => setInfoKey(infoKey === m.key ? null : m.key)}
                                      aria-label={`How to measure ${m.name}`}
                                      aria-expanded={infoKey === m.key}
                                      className="shrink-0 text-[#777777] transition-colors hover:text-[#222222]"
                                    >
                                      <Info size={15} strokeWidth={1.5} />
                                    </button>
                                    {m.name}
                                  </span>
                                </td>
                                {m.values.map((v, i) => (
                                  <td
                                    key={`${m.key}-${chart.sizes[i]}`}
                                    className={`border-b border-[#EAEAEA] p-3 text-center text-[13px] text-[#222222] ${
                                      i % 2 === 1 ? "bg-[#F8F8F8]" : "bg-white"
                                    }`}
                                  >
                                    {fmt(v, unit)}
                                  </td>
                                ))}
                              </tr>
                              {infoKey === m.key && info && (
                                <tr>
                                  <td colSpan={chart.sizes.length + 1} className="border-b border-[#EAEAEA] bg-[#F8F8F8] p-4">
                                    <div className="flex items-start gap-4">
                                      <svg viewBox="0 0 40 36" className="mt-0.5 h-9 w-12 shrink-0" fill="none" stroke="#222222" strokeWidth="1.4" aria-hidden="true">
                                        <path d={info.diagram} strokeLinecap="round" strokeLinejoin="round" />
                                      </svg>
                                      <div>
                                        <p className="text-[13px] font-medium text-[#222222]">{infoMeasure?.name}</p>
                                        <p className="mt-1 text-[12px] leading-relaxed text-[#777777]">{info.text}</p>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Size conversions carousel */}
                    <div className="mt-10 flex items-center justify-between">
                      <h3 className="text-[15px] font-medium text-[#222222]">Size conversions</h3>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => scrollConvBy(-260)}
                          aria-label="Previous conversions"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-[#222222] transition-colors hover:border-charcoal"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollConvBy(260)}
                          aria-label="Next conversions"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 text-[#222222] transition-colors hover:border-charcoal"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </div>
                    <div
                      ref={convScrollRef}
                      className="no-scrollbar mt-4 flex snap-x gap-3 overflow-x-auto pb-1"
                    >
                      {chart.sizes.map((s) => (
                        <div
                          key={s}
                          className="w-[46%] min-w-[170px] shrink-0 snap-start rounded-[5px] border border-[#EAEAEA] bg-white p-4"
                        >
                          <p className="text-[15px] font-semibold text-[#222222]">{s}</p>
                          <p className="text-[11px] text-[#777777]">{intlFor(s, chart.groups)}</p>
                          <div className="my-3 border-t border-[#EAEAEA]" />
                          <dl className="space-y-2 text-[12px]">
                            <div className="flex justify-between">
                              <dt className="font-medium text-[#222222]">International</dt>
                              <dd className="text-[#222222]">{intlFor(s, chart.groups)}</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt className="font-medium text-[#222222]">EU</dt>
                              <dd className="text-[#222222]">{parseSizeNum(s) ?? s}</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt className="font-medium text-[#222222]">UK/US</dt>
                              <dd className="text-[#222222]">{ukUsFor(s, chart.groups)}</dd>
                            </div>
                          </dl>
                        </div>
                      ))}
                    </div>

                    {/* Assistance */}
                    <div className="mt-12 pb-4 text-center">
                      <h3 className="text-lg font-medium leading-snug text-[#222222]">
                        Still unsure about
                        <br />
                        your size?
                      </h3>
                      <div className="mt-6 flex items-start justify-center gap-10">
                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex w-32 flex-col items-center gap-2"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 text-[#222222]">
                              <MessageCircle size={18} strokeWidth={1.5} />
                            </span>
                            <span className="text-[13px] font-medium text-[#222222]">WhatsApp</span>
                            <span className="text-[11px] leading-relaxed text-[#777777]">
                              Chat with a tailor about your fit
                            </span>
                          </a>
                        )}
                        <a
                          href={businessEmail ? `mailto:${businessEmail}` : "/contact"}
                          className="flex w-32 flex-col items-center gap-2"
                        >
                          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 text-[#222222]">
                            <Mail size={18} strokeWidth={1.5} />
                          </span>
                          <span className="text-[13px] font-medium text-[#222222]">Email</span>
                          <span className="break-all text-[11px] leading-relaxed text-[#777777]">
                            {businessEmail ?? "Message us from the contact page"}
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
