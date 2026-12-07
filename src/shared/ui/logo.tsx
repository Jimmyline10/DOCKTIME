import { cn } from "@/shared/lib/utils";

/** Isotipo: andén de carga con puerta seccional. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-md bg-brand-600 text-white", className ?? "h-8 w-8")}>
      <svg viewBox="0 0 24 24" fill="none" className="h-[62%] w-[62%]" aria-hidden>
        <path d="M3 9 12 4l9 5v11H3V9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M7 20v-7h10v7M7 15.5h10M7 18h10" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

export function Logo({ compact, tone = "light", className }: { compact?: boolean; tone?: "light" | "dark"; className?: string }) {
  const onDark = tone === "dark";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && (
        <div className="leading-none">
          <p className={cn("text-[15px] font-semibold tracking-tight", onDark ? "text-white" : "text-slate-900")}>DockTime</p>
          <p className={cn("mt-1 text-[11px]", onDark ? "text-slate-400" : "text-slate-500")}>Gestión de recepción</p>
        </div>
      )}
    </div>
  );
}
