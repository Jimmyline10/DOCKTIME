import { useId } from "react";
import { cn } from "@/shared/lib/utils";

/**
 * Isotipo DockTime: andén con cortina enrollable (Dock) y aguja de reloj (Time)
 * sobre degradado azul corporativo. Mismo trazo que el ícono de la app (PWA).
 */
export function LogoGlyph({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`dt-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4b7bf5" />
          <stop offset="0.55" stopColor="#2450d8" />
          <stop offset="1" stopColor="#1a2f7a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#dt-bg-${id})`} />
      <path d="M13 27 32 15l19 12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="18" y="29" width="28" height="21" rx="2.5" fill="none" stroke="#fff" strokeWidth="3.5" />
      <path d="M18 36h28M18 42h28" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" />
      <circle cx="47" cy="47" r="10" fill="#fff" />
      <path d="M47 41.5V47l3.5 2.5" fill="none" stroke="#2450d8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return <LogoGlyph className={cn("shrink-0 drop-shadow-sm", className ?? "h-8 w-8")} />;
}

export function Logo({ compact, tone = "light", className }: { compact?: boolean; tone?: "light" | "dark"; className?: string }) {
  const onDark = tone === "dark";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="h-9 w-9" />
      {!compact && (
        <div className="leading-none">
          <p className={cn("text-[16px] font-bold tracking-tight", onDark ? "text-white" : "text-slate-900")}>
            Dock<span className={onDark ? "text-brand-400" : "text-brand-600"}>Time</span>
          </p>
          <p className={cn("mt-1 text-[11px]", onDark ? "text-slate-400" : "text-slate-500")}>Gestión de recepción</p>
        </div>
      )}
    </div>
  );
}
