import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/utils";

const DOW = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Calendario mensual compacto: marca los días con citas y enlaza a la agenda de esa semana. */
export function MiniCalendar({
  month,
  today,
  marks,
  dayHref,
  prevHref,
  nextHref,
}: {
  /** "YYYY-MM" */
  month: string;
  today: string;
  /** fecha ISO → cantidad de citas */
  marks: Record<string, number>;
  dayHref: (date: string) => string;
  prevHref?: string;
  nextHref?: string;
}) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // lunes = 0
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        {prevHref ? (
          <Link href={prevHref} scroll={false} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mes anterior">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        ) : (
          <span />
        )}
        <p className="text-[13px] font-bold uppercase tracking-wide text-slate-800">
          {MONTHS[m - 1]} {y}
        </p>
        {nextHref ? (
          <Link href={nextHref} scroll={false} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mes siguiente">
            <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span />
        )}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DOW.map((d) => (
          <span key={d} className="pb-1 text-[10px] font-bold text-slate-400">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const date = iso(y, m - 1, d);
          const n = marks[date] ?? 0;
          const isToday = date === today;
          return (
            <Link
              key={i}
              href={dayHref(date)}
              title={n ? `${n} cita(s)` : undefined}
              className={cn(
                "relative flex aspect-square items-center justify-center rounded-lg text-[13px] font-medium transition-colors",
                isToday ? "bg-brand-600 font-bold text-white" : n ? "bg-brand-50 font-semibold text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {d}
              {n > 0 && <span className={cn("absolute bottom-1 h-1 w-1 rounded-full", isToday ? "bg-white" : "bg-brand-600")} />}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
