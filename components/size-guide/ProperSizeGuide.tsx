"use client";
import { Fragment, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info, Mail, MessageCircle } from "lucide-react";
import {
  defaultChart,
  intlFor,
  measurementInfo,
  parseSizeNum,
  ukUsFor,
  type SizeChart,
} from "@/lib/size-guide/chart";

// The full ROYSON size guide: per-category measurement tables with a
// frozen label column, cm/inch toggle, per-measurement explanations and
// size-conversion cards — the same chart engine as the product drawer.

type Group = SizeChart["groups"];

const TABS: { group: Group; label: string; sizes: string[] }[] = [
  { group: "shirts", label: "Shirts", sizes: ["38", "40", "42", "44", "46"] },
  { group: "suits", label: "Suits & Blazers", sizes: ["46", "48", "50", "52", "54"] },
  { group: "trousers", label: "Trousers", sizes: ["30", "32", "34", "36", "38"] },
  { group: "waistcoats", label: "Waistcoats", sizes: ["46", "48", "50", "52", "54"] },
];

function fmt(v: number, unit: "cm" | "in"): string {
  const n = unit === "cm" ? v : v / 2.54;
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function ProperSizeGuide({
  whatsappUrl = null,
  businessEmail = null,
}: {
  whatsappUrl?: string | null;
  businessEmail?: string | null;
}) {
  const [active, setActive] = useState<Group>("suits");
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const convScrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; left: number } | null>(null);

  const tab = TABS.find((t) => t.group === active) ?? TABS[1];
  const chart = useMemo(() => defaultChart(tab.group, tab.sizes), [tab]);
  const infoMeasure = infoKey ? chart.measurements.find((m) => m.key === infoKey) : null;
  const info = infoMeasure ? measurementInfo(infoMeasure.key, infoMeasure.name) : null;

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

  return (
    <div>
      {/* Category tabs */}
      <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-[#EAEAEA]" role="tablist" aria-label="Garment type">
        {TABS.map((t) => (
          <button
            key={t.group}
            type="button"
            role="tab"
            aria-selected={active === t.group}
            onClick={() => {
              setActive(t.group);
              setInfoKey(null);
            }}
            className={`pb-3 text-sm transition-colors ${
              active === t.group
                ? "font-medium text-[#222222] underline underline-offset-8"
                : "text-[#777777] hover:text-[#222222]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#222222]">Tailored fit</p>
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

      {/* Measurement table with frozen first column */}
      <div
        ref={tableScrollRef}
        className="no-scrollbar mt-6 cursor-grab touch-pan-y overflow-x-auto active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        <table className="w-full min-w-[640px] border-separate border-spacing-0 bg-white">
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

      {/* Size conversions */}
      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-[15px] font-medium text-[#222222]">Size conversions</h2>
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
      <div ref={convScrollRef} className="no-scrollbar mt-4 flex snap-x gap-3 overflow-x-auto pb-1">
        {chart.sizes.map((s) => (
          <div
            key={s}
            className="w-[46%] min-w-[180px] shrink-0 snap-start rounded-[5px] border border-[#EAEAEA] bg-white p-4"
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
      <div className="mt-14 text-center">
        <h2 className="text-lg font-medium leading-snug text-[#222222]">
          Still unsure about
          <br />
          your size?
        </h2>
        <div className="mt-6 flex items-start justify-center gap-10">
          {whatsappUrl && (
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex w-32 flex-col items-center gap-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 text-[#222222]">
                <MessageCircle size={18} strokeWidth={1.5} />
              </span>
              <span className="text-[13px] font-medium text-[#222222]">WhatsApp</span>
              <span className="text-[11px] leading-relaxed text-[#777777]">Chat with a tailor about your fit</span>
            </a>
          )}
          <a href={businessEmail ? `mailto:${businessEmail}` : "/contact"} className="flex w-32 flex-col items-center gap-2">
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
  );
}
