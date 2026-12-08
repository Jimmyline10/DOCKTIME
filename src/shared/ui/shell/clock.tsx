"use client";
import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { APP_TIMEZONE } from "@/shared/lib/dates";
import { capitalize, cn } from "@/shared/lib/utils";

/** Fecha y hora de Lima. Se muestra al pie del menú lateral (solo en escritorio). */
export function Clock({ compact }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <div className={compact ? "h-9" : "h-[52px]"} />;
  const date = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, weekday: "long", day: "2-digit", month: "long" }).format(now);
  const time = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  if (compact) {
    return (
      <p className="text-center text-[13px] font-bold tabular-nums text-slate-800" title={`${capitalize(date)} · Hora de Lima`}>
        {time}
      </p>
    );
  }
  return (
    <div className={cn("flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200")} title="Hora de Lima (UTC−5)">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-600 text-white">
        <Clock3 className="h-4 w-4" />
      </span>
      <div className="min-w-0 leading-tight">
        <p className="text-lg font-bold tabular-nums tracking-tight text-slate-900">{time}</p>
        <p className="truncate text-[11px] text-slate-500">{capitalize(date)}</p>
      </div>
    </div>
  );
}
