import type { StatusTone } from "@/lib/account/format";

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "border-line bg-white text-neutral-600",
  positive: "border-navy/15 bg-navy/[0.06] text-navy",
  warning: "border-amber-800/20 bg-amber-50/80 text-amber-900",
};

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: StatusTone;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] ${TONE_CLASSES[tone]}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-current opacity-70"
      />
      {label}
    </span>
  );
}
