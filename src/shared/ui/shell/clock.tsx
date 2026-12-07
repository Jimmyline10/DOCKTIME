"use client";
import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { APP_TIMEZONE } from "@/shared/lib/dates";
import { capitalize } from "@/shared/lib/utils";

export function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const date = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, weekday: "short", day: "2-digit", month: "short" }).format(now);
  const time = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  return (
    <div className="hidden items-center gap-2 text-[13px] text-slate-500 sm:flex" title="Hora de Lima (UTC−5)">
      <CalendarDays className="h-4 w-4 text-slate-400" />
      <span>{capitalize(date.replace(/\./g, ""))}</span>
      <span className="font-medium tabular-nums text-slate-900">{time}</span>
    </div>
  );
}
