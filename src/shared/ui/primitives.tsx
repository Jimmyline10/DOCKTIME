import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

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
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-medium text-slate-500">{eyebrow}</div>}
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Tarjetas de indicadores a color (tinte suave, borde y título del color del estado). */
const STAT_STYLE: Record<BadgeTone, { box: string; title: string; icon: string; ring: string }> = {
  green: { box: "border-emerald-300 bg-gradient-to-br from-emerald-50 to-white", title: "text-emerald-700", icon: "bg-emerald-500 text-white", ring: "border-emerald-200" },
  blue: { box: "border-sky-300 bg-gradient-to-br from-sky-50 to-white", title: "text-sky-700", icon: "bg-sky-500 text-white", ring: "border-sky-200" },
  amber: { box: "border-amber-300 bg-gradient-to-br from-amber-50 to-white", title: "text-amber-700", icon: "bg-amber-500 text-white", ring: "border-amber-200" },
  violet: { box: "border-violet-300 bg-gradient-to-br from-violet-50 to-white", title: "text-violet-700", icon: "bg-violet-500 text-white", ring: "border-violet-200" },
  red: { box: "border-red-300 bg-gradient-to-br from-red-50 to-white", title: "text-red-700", icon: "bg-red-500 text-white", ring: "border-red-200" },
  slate: { box: "border-slate-300 bg-gradient-to-br from-slate-50 to-white", title: "text-slate-700", icon: "bg-slate-500 text-white", ring: "border-slate-200" },
};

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
      <span className={cn("pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 rounded-full border-[14px] opacity-60", st.ring)} aria-hidden />
      <div className="relative flex items-center gap-2.5">
        {icon && <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm [&_svg]:h-4 [&_svg]:w-4", st.icon)}>{icon}</span>}
        <p className={cn("text-[13px] font-semibold leading-tight", st.title)}>{label}</p>
      </div>
      <p className="relative mt-2.5 text-[28px] font-bold leading-none tabular-nums tracking-tight text-slate-900">{value}</p>
      {hint && <p className="relative mt-1.5 text-xs text-slate-500">{hint}</p>}
    </>
  );
  const cls = cn("relative block overflow-hidden rounded-xl border p-4 shadow-[var(--shadow-card)]", st.box);
  if (href) {
    return (
      <Link href={href} className={cn(cls, "transition hover:-translate-y-0.5 hover:shadow-md")}>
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

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]">{children}</table>
    </div>
  );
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
