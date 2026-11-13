import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  variant = "dark",
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="Aurea Studio — inicio"
    >
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl text-sm font-semibold transition-transform group-hover:-rotate-6",
          variant === "dark" ? "bg-ink-900 text-gold-400" : "bg-cream-50 text-ink-900",
        )}
      >
        A
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-lg tracking-[0.18em]",
            variant === "dark" ? "text-ink-900" : "text-cream-50",
          )}
        >
          AUREA
        </span>
        <span
          className={cn(
            "mt-1 text-[9px] font-medium tracking-[0.42em]",
            variant === "dark" ? "text-ink-500" : "text-cream-200/70",
          )}
        >
          STUDIO
        </span>
      </span>
    </Link>
  );
}
