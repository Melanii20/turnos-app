import { cn } from "@/lib/utils";

type Tone = "brand" | "neutral" | "warning" | "success" | "danger" | "info" | "gold";

const tones: Record<Tone, string> = {
  brand: "bg-brand-50 text-brand-800 ring-brand-600/15",
  neutral: "bg-cream-100 text-ink-700 ring-ink-900/10",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/20",
  success: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  danger: "bg-red-50 text-red-700 ring-red-600/20",
  info: "bg-sky-50 text-sky-800 ring-sky-600/20",
  gold: "bg-gold-300/25 text-ink-800 ring-gold-500/25",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
