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
    <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b border-ink-700/70 px-5 py-4", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-750 text-brand-400 ring-1 ring-ink-600">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold uppercase tracking-wide text-slate-100">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export type BadgeTone = "blue" | "amber" | "violet" | "green" | "red" | "slate";

const TONES: Record<BadgeTone, string> = {
  blue: "bg-accent-500/12 text-accent-400 ring-accent-500/30",
  amber: "bg-amber-500/12 text-amber-300 ring-amber-500/30",
  violet: "bg-violet-500/12 text-violet-300 ring-violet-500/30",
  green: "bg-brand-500/12 text-brand-300 ring-brand-500/30",
  red: "bg-red-500/12 text-red-300 ring-red-500/30",
  slate: "bg-slate-500/12 text-slate-300 ring-slate-500/30",
};

const DOTS: Record<BadgeTone, string> = {
  blue: "bg-accent-400",
  amber: "bg-amber-400",
  violet: "bg-violet-400",
  green: "bg-brand-400",
  red: "bg-red-400",
  slate: "bg-slate-400",
};

export function Badge({ tone = "slate", children, dot = true, className }: { tone?: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset",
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
  icon,
  actions,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-4">
        {icon && (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[var(--shadow-glow)]">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-xl font-extrabold uppercase tracking-wide text-white md:text-2xl">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-xs uppercase tracking-wide text-slate-400">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "green",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: BadgeTone;
}) {
  const ring: Record<BadgeTone, string> = {
    green: "from-brand-500/20 text-brand-300",
    blue: "from-accent-500/20 text-accent-400",
    amber: "from-amber-500/20 text-amber-300",
    violet: "from-violet-500/20 text-violet-300",
    red: "from-red-500/20 text-red-300",
    slate: "from-slate-500/20 text-slate-300",
  };
  return (
    <div className="surface relative overflow-hidden p-5">
      <div className={cn("pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br to-transparent blur-xl", ring[tone])} />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="label-caps">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-white">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        {icon && <div className={cn("rounded-lg bg-ink-750 p-2.5 ring-1 ring-ink-600", ring[tone])}>{icon}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-4 rounded-2xl bg-ink-750 p-4 text-slate-400 ring-1 ring-ink-600">{icon}</div>}
      <p className="text-sm font-bold uppercase tracking-wide text-slate-200">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-slate-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "red", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <div className={cn("rounded-lg px-3.5 py-2.5 text-sm ring-1 ring-inset", TONES[tone], className)}>{children}</div>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th className={cn("border-b border-ink-700 bg-ink-800/60 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-ink-700/60 px-4 py-3 align-middle text-slate-300", className)}>{children}</td>;
}
