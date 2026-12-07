"use client";
import { useEffect, useState } from "react";
import { APP_TIMEZONE } from "@/shared/lib/dates";

export function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const date = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, weekday: "long", day: "2-digit", month: "long" }).format(now);
  const time = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  return (
    <div className="hidden items-center gap-3 text-right sm:flex">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">{date}</p>
        <p className="text-[10px] uppercase tracking-wider text-slate-500">Hora Lima</p>
      </div>
      <span className="rounded-lg bg-ink-800 px-3 py-1.5 font-mono text-lg font-bold tabular-nums text-white ring-1 ring-ink-600">{time}</span>
    </div>
  );
}
