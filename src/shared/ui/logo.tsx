import Image from "next/image";
import { cn } from "@/shared/lib/utils";
import vegaLogo from "../../../public/brand/vega-logo.png";

/** Logo oficial de Vega Trapiche (fondo rojo, logotipo blanco). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src={vegaLogo}
      alt="Vega Trapiche"
      priority
      sizes="64px"
      className={cn("shrink-0 rounded-lg object-cover shadow-sm", className ?? "h-9 w-9")}
    />
  );
}

/** Marca del sistema: Vega Connect. */
export function Logo({ compact, tone = "light", className }: { compact?: boolean; tone?: "light" | "dark"; className?: string }) {
  const onDark = tone === "dark";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={cn("h-9 w-9", onDark && "ring-1 ring-white/30")} />
      {!compact && (
        <div className="leading-none">
          <p className={cn("text-[16px] font-extrabold tracking-tight", onDark ? "text-white" : "text-slate-900")}>
            Vega <span className={onDark ? "font-semibold text-white/85" : "text-brand-600"}>Connect</span>
          </p>
          <p className={cn("mt-1 text-[11px]", onDark ? "text-white/70" : "text-slate-500")}>Portal de proveedores</p>
        </div>
      )}
    </div>
  );
}
