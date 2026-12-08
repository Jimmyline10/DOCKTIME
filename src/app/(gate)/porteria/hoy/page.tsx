import Link from "next/link";
import { CalendarX2, ChevronRight } from "lucide-react";
import { STATUS_META } from "@/modules/appointments/domain/appointment";
import { gateToday, type GateTodayRow } from "@/modules/gate/queries";
import { capitalize } from "@/shared/lib/utils";
import { formatLongDate, formatTime, todayISO } from "@/shared/lib/dates";
import { cn } from "@/shared/lib/utils";

export const dynamic = "force-dynamic";

const DOT: Record<string, string> = {
  blue: "bg-sky-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  slate: "bg-slate-400",
};

export default async function GateTodayPage() {
  let rows: GateTodayRow[] = [];
  let failed = false;
  try {
    rows = await gateToday();
  } catch {
    failed = true;
  }
  const pending = rows.filter((r) => r.status === "scheduled").length;
  const inside = rows.filter((r) => r.status === "arrived" || r.status === "unloading").length;
  const done = rows.filter((r) => r.status === "completed").length;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[20px] font-extrabold tracking-tight text-slate-900">Llegadas de hoy</p>
        <p className="text-[13px] text-slate-500">{capitalize(formatLongDate(todayISO()))}</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Kpi label="Por llegar" value={pending} className="from-sky-600 to-blue-700" />
        <Kpi label="Dentro" value={inside} className="from-amber-500 to-orange-600" />
        <Kpi label="Salieron" value={done} className="from-emerald-600 to-teal-700" />
      </div>

      {failed ? (
        <p className="rounded-2xl bg-white p-6 text-center text-[13px] text-slate-500 ring-1 ring-slate-200">No se pudo cargar la lista. Avise al administrador del sistema.</p>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center ring-1 ring-slate-200">
          <CalendarX2 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-bold text-slate-900">Sin citas para hoy</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r) => {
            const meta = STATUS_META[r.status];
            return (
              <li key={r.code}>
                <Link href={`/porteria?codigo=${encodeURIComponent(r.code)}`} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200 transition active:scale-[0.99]">
                  <div className="w-14 shrink-0 text-center">
                    <p className="text-[16px] font-extrabold tabular-nums text-slate-900">{formatTime(r.start_time)}</p>
                    <p className="text-[11px] text-slate-400">{formatTime(r.end_time)}</p>
                  </div>
                  <span className="h-10 w-px bg-slate-200" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-slate-900">{r.company}</p>
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="rounded border border-slate-400 px-1 font-mono font-bold text-slate-700">{r.plate}</span>
                      {r.dock}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-600">
                      <span className={cn("h-2 w-2 rounded-full", DOT[meta.tone] ?? "bg-slate-400")} />
                      {meta.label}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Kpi({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={cn("rounded-2xl bg-gradient-to-br p-3 text-white shadow-md", className)}>
      <p className="text-[26px] font-extrabold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-[11.5px] font-semibold text-white/85">{label}</p>
    </div>
  );
}
