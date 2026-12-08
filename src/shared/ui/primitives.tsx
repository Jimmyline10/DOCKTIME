import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { ResponsiveTable } from "./responsive-table";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("surface", className)}>{children}</div>;
}

export function CardHeader({
  title,
  subtitle,
  icon,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export type BadgeTone = "blue" | "amber" | "violet" | "green" | "red" | "slate";

export const TONES: Record<BadgeTone, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/20",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export const DOTS: Record<BadgeTone, string> = {
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  slate: "bg-slate-400",
};

export function Badge({ tone = "slate", children, dot = true, className }: { tone?: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[tone])} />}
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Se conserva por compatibilidad; el encabezado corporativo no muestra ícono. */
  icon?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-5 sm:gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-medium text-slate-500">{eyebrow}</div>}
        <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[22px] sm:font-semibold">{title}</h1>
        {description && <p className="mt-1 line-clamp-2 max-w-3xl text-[13px] text-slate-500 sm:line-clamp-none sm:text-sm">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}

/** Tarjetas de indicadores a color (tinte suave, borde y título del color del estado). */
const STAT_STYLE: Record<BadgeTone, { box: string; glow: string }> = {
  green: { box: "from-emerald-600 via-emerald-600 to-teal-700", glow: "shadow-emerald-600/25" },
  blue: { box: "from-sky-600 via-sky-600 to-blue-700", glow: "shadow-sky-600/25" },
  amber: { box: "from-amber-500 via-orange-500 to-orange-600", glow: "shadow-orange-500/25" },
  violet: { box: "from-violet-600 via-violet-600 to-purple-700", glow: "shadow-violet-600/25" },
  red: { box: "from-brand-600 via-brand-600 to-brand-800", glow: "shadow-brand-600/25" },
  slate: { box: "from-slate-600 via-slate-600 to-slate-800", glow: "shadow-slate-600/25" },
};

/** Indicador tipo panel ERP: tarjeta de color sólido, número grande, ícono de fondo y pie "Ver detalle". */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "blue",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: BadgeTone;
  /** Si se indica, la tarjeta es un enlace (p. ej. al listado filtrado). */
  href?: string;
}) {
  const st = STAT_STYLE[tone];
  const body = (
    <>
      {/* Decoración */}
      <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10" aria-hidden />
      <span className="pointer-events-none absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-white/[0.07]" aria-hidden />
      {icon && (
        <span
          className="pointer-events-none absolute bottom-7 right-1 hidden text-white/10 sm:block transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 [&_svg]:h-16 [&_svg]:w-16 [&_svg]:stroke-[1.5]"
          aria-hidden
        >
          {icon}
        </span>
      )}

      <div className="relative flex flex-1 items-start justify-between gap-2 px-3.5 pb-2.5 pt-3.5 sm:gap-3 sm:px-4 sm:pb-3 sm:pt-4">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold leading-snug text-white/90 sm:text-[13px]">{label}</p>
          <p className="mt-1 text-[28px] font-extrabold sm:mt-1.5 sm:text-[34px] leading-none tabular-nums tracking-tight drop-shadow-sm">{value}</p>
        </div>
        {icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/20 ring-1 ring-inset ring-white/30 backdrop-blur-sm sm:h-10 sm:w-10 sm:rounded-xl [&_svg]:h-4 [&_svg]:w-4 sm:[&_svg]:h-5 sm:[&_svg]:w-5">
            {icon}
          </span>
        )}
      </div>

      <div className="relative flex items-center justify-between gap-2 border-t border-white/15 bg-black/10 px-3.5 py-1.5 text-[11px] font-medium sm:px-4 sm:py-2 sm:text-[12px] text-white/90">
        <span className="min-w-0 leading-snug">{hint ?? " "}</span>
        {href && (
          <span className="flex shrink-0 items-center gap-1 font-semibold transition-transform group-hover:translate-x-0.5">
            Ver <span aria-hidden>→</span>
          </span>
        )}
      </div>
    </>
  );
  const cls = cn("group relative flex flex-col overflow-hidden rounded-xl bg-gradient-to-br text-white shadow-lg", st.box, st.glow);
  if (href) {
    return (
      <Link href={href} className={cn(cls, "transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2")}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">{icon}</div>}
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-md text-[13px] text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "red", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <div className={cn("rounded-md px-3.5 py-2.5 text-[13px] ring-1 ring-inset", TONES[tone], className)}>{children}</div>;
}

/** Tabla de datos: en el teléfono se convierte en tarjetas (ver ResponsiveTable). */
export function Table({ children }: { children: ReactNode }) {
  return <ResponsiveTable>{children}</ResponsiveTable>;
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        "whitespace-nowrap border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-500",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-slate-100 px-4 py-2.5 align-middle text-slate-700", className)}>{children}</td>;
}

/** Lista de datos clave/valor para fichas de detalle. */
export function DataItem({ label, value, mono, className }: { label: string; value: ReactNode; mono?: boolean; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={cn("mt-1 text-[13px] font-medium text-slate-900", mono && "font-mono")}>{value || <span className="text-slate-400">—</span>}</dd>
    </div>
  );
}
