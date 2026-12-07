import { cn } from "@/shared/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 text-white shadow-[var(--shadow-glow)]",
        className ?? "h-10 w-10",
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[60%] w-[60%]" aria-hidden>
        <path d="M3 9.5 12 4l9 5.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M7 21v-7h10v7" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M7 17.5h10" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17.5" cy="7.5" r="0" />
      </svg>
    </div>
  );
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      {!compact && (
        <div className="leading-tight">
          <p className="text-lg font-black tracking-tight text-white">
            DOCK<span className="text-brand-400">TIME</span>
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Gestión de recepción</p>
        </div>
      )}
    </div>
  );
}
