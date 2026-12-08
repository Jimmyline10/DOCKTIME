"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CalendarCheck2, ChevronLeft, ChevronRight, Lock, Plus, Truck } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { addDays, formatShortDate, formatTime } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Modal } from "@/shared/ui/modal";
import { STATUS_META, type AppointmentStatus, type Tone } from "../../domain/appointment";
import { cellKey, indexCells, type SlotCell } from "../../domain/availability";
import { unblockSlotAction } from "../actions";
import { ScheduleRequestModal } from "@/modules/requests/ui/schedule-modal";
import { BookingModal, type SelectedSlot } from "./booking-modal";
import type { BoardData, BoardDock, BoardSlot } from "./board-types";

/** Tarjeta de cita compacta: borde y texto del color del estado (estilo tablero de recepción). */
const TONE_CARD: Record<Tone, string> = {
  blue: "border-blue-300 bg-blue-50 text-blue-800 hover:border-blue-500",
  amber: "border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-500",
  violet: "border-violet-300 bg-violet-50 text-violet-800 hover:border-violet-500",
  green: "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-500",
  red: "border-red-300 bg-red-50 text-red-800 hover:border-red-500",
  slate: "border-slate-300 bg-slate-100 text-slate-600",
};
const TONE_DOT: Record<Tone, string> = {
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  slate: "bg-slate-400",
};

const WEEKDAY = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];
const weekdayName = (iso: string) => WEEKDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()];
const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

type View = "all" | "free" | "busy";
const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "free", label: "Disponibles" },
  { value: "busy", label: "Ocupados" },
];

const STAFF_LEGEND: AppointmentStatus[] = ["scheduled", "arrived", "unloading", "completed", "no_show"];

function Legend({ mode }: { mode: BoardData["mode"] }) {
  if (mode === "supplier") {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border border-dashed border-emerald-500" />Disponible</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" />Mi cita</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-300" />No disponible</span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
      {STAFF_LEGEND.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", TONE_DOT[STATUS_META[s].tone])} />
          {STATUS_META[s].label}
        </span>
      ))}
      <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-300" />Bloqueado</span>
    </div>
  );
}

export function WeekBoard({ data }: { data: BoardData }) {
  const router = useRouter();
  const [selected, setSelected] = useState<SelectedSlot | null>(null);
  const [dockFilter, setDockFilter] = useState<string>("all");
  const [view, setView] = useState<View>("all");
  const [unblock, setUnblock] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const staff = data.mode === "staff";
  const index = useMemo(() => indexCells(data.cells), [data.cells]);
  const docks = dockFilter === "all" ? data.docks : data.docks.filter((d) => d.id === dockFilter);
  const isBooked = (c: SlotCell) => !!c.appointmentId || c.state === "taken" || c.state === "mine";

  /** Resumen por día: citas, libres, % de ocupación y desglose por estado. */
  const days = useMemo(() => {
    return data.days.map((date) => {
      const cells = data.cells.filter((c) => c.date === date);
      const capacity = cells.filter((c) => c.state !== "blocked").length;
      const booked = cells.filter(isBooked);
      const byStatus = new Map<AppointmentStatus, number>();
      for (const c of booked) {
        const a = c.appointmentId ? data.appointments[c.appointmentId] : undefined;
        if (a) byStatus.set(a.status, (byStatus.get(a.status) ?? 0) + 1);
      }
      return {
        date,
        booked: booked.length,
        free: cells.filter((c) => c.state === "free").length,
        pct: capacity ? Math.min(100, Math.round((booked.length / capacity) * 100)) : 0,
        byStatus,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.days, data.cells, data.appointments]);
  const weekBooked = days.reduce((n, d) => n + d.booked, 0);
  const weekFree = days.reduce((n, d) => n + d.free, 0);

  const go = (week: string) =>
    router.push(`/agenda?semana=${week}${data.activeRequestId ? `&solicitud=${data.activeRequestId}` : ""}`);
  const weekEnd = addDays(data.weekStart, 6);

  async function confirmUnblock() {
    if (!unblock) return;
    setBusy(true);
    const res = await unblockSlotAction(unblock);
    setBusy(false);
    setUnblock(null);
    if (res.ok) {
      toast.success("Espacio desbloqueado");
      router.refresh();
    } else toast.error(res.error);
  }

  function renderCell(cell: SlotCell | undefined, dock: BoardDock, slot: BoardSlot, date: string) {
    if (!cell) return null;
    const visible = view === "all" || (view === "free" && cell.state === "free") || (view === "busy" && isBooked(cell));
    if (!visible) return <div className="h-[26px]" />;

    const row = "flex h-[26px] w-full items-center gap-1.5 rounded border px-1.5 text-[11px] transition-colors";
    const code = <span className="w-6 shrink-0 font-mono text-[10px] font-bold opacity-60">{dock.code}</span>;

    if (cell.state === "free") {
      return (
        <button
          type="button"
          onClick={() => setSelected({ date, slot, dock })}
          className={cn(row, "group border-dashed border-slate-300 bg-white text-slate-400 hover:border-solid hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700")}
          title={`Reservar ${dock.name} · ${formatTime(slot.startTime)}`}
          aria-label={`Reservar ${dock.name} el ${date} a las ${formatTime(slot.startTime)}`}
        >
          {code}
          <span className="flex-1 truncate text-left opacity-0 transition group-hover:opacity-100">Reservar</span>
          <Plus className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-emerald-600" strokeWidth={2.5} />
        </button>
      );
    }

    if (cell.state === "mine" && cell.appointmentId && !staff) {
      return (
        <Link href={`/citas/${cell.appointmentId}`} className={cn(row, "h-auto min-h-[26px] py-1", TONE_CARD.blue)}>
          <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[11px] font-bold uppercase">Mi cita · {dock.code}</span>
            <span className="block text-[9px] font-semibold uppercase tracking-wide opacity-70">Ver detalle</span>
          </span>
        </Link>
      );
    }

    if (staff && cell.appointmentId) {
      const a = data.appointments[cell.appointmentId];
      const tone = a ? STATUS_META[a.status].tone : "blue";
      return (
        <Link
          href={`/citas/${cell.appointmentId}`}
          className={cn(row, "h-auto min-h-[26px] py-1", TONE_CARD[tone])}
          title={a ? `${a.code} · ${a.companyName} · ${a.vehiclePlate} · ${STATUS_META[a.status].label}` : undefined}
        >
          <Truck className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[11px] font-bold uppercase">{a?.companyName ?? "Ocupado"}</span>
            <span className="block truncate text-[9px] font-semibold uppercase tracking-wide opacity-75">
              {a ? `${STATUS_META[a.status].label} · ${dock.code}` : dock.code}
            </span>
          </span>
        </Link>
      );
    }

    if (cell.state === "blocked" && staff && cell.blockId) {
      return (
        <button
          type="button"
          onClick={() => setUnblock(cell.blockId)}
          className={cn(row, "border-red-200 bg-[repeating-linear-gradient(45deg,#fef2f2_0,#fef2f2_4px,#fee2e2_4px,#fee2e2_8px)] text-red-700 hover:border-red-400")}
          title="Clic para desbloquear"
        >
          {code}
          <span className="flex-1 truncate text-left font-semibold uppercase">Bloqueado</span>
          <Ban className="h-3 w-3 shrink-0" />
        </button>
      );
    }

    return (
      <div className={cn(row, "border-transparent bg-slate-100 text-slate-400")}>
        {code}
        <span className="flex-1 truncate">{cell.state === "past" ? "—" : "No disponible"}</span>
        {cell.state !== "past" && <Lock className="h-3 w-3 shrink-0" />}
      </div>
    );
  }

  const cols = `112px repeat(${data.days.length}, minmax(150px, 1fr))`;

  return (
    <div className="surface overflow-hidden">
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-300 bg-white shadow-[var(--shadow-xs)]">
            <button type="button" onClick={() => go(addDays(data.weekStart, -7))} className="flex h-9 w-9 items-center justify-center rounded-l-md text-slate-500 hover:bg-slate-50" aria-label="Semana anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="h-9 border-x border-slate-200 px-3 text-[13px] font-semibold leading-9 tabular-nums text-slate-900">
              {formatShortDate(data.weekStart)} – {formatShortDate(weekEnd)}
            </span>
            <button type="button" onClick={() => go(addDays(data.weekStart, 7))} className="flex h-9 w-9 items-center justify-center rounded-r-md text-slate-500 hover:bg-slate-50" aria-label="Semana siguiente">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button variant="outline" onClick={() => router.push(data.activeRequestId ? `/agenda?solicitud=${data.activeRequestId}` : "/agenda")}>
            Hoy
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="radiogroup" aria-label="Mostrar" className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={view === v.value}
                onClick={() => setView(v.value)}
                className={cn("h-8 rounded px-3 text-[12px] font-semibold transition", view === v.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              value={dockFilter}
              onChange={(e) => setDockFilter(e.target.value)}
              className="h-9 appearance-none rounded-md border border-slate-300 bg-white pl-3 pr-8 text-[12px] font-semibold uppercase text-slate-700 shadow-[var(--shadow-xs)] focus:border-brand-500 focus:outline-none focus:ring-[3px] focus:ring-brand-500/15"
              aria-label="Filtrar por andén"
            >
              <option value="all">Todos los andenes</option>
              {data.docks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <ChevronRight className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rotate-90 text-slate-400" />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2">
        <Legend mode={data.mode} />
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {data.docks.length} espacios por horario · <span className="text-emerald-700">{weekFree} libres</span>
        </span>
      </div>

      {data.days.length === 0 || data.slots.length === 0 || data.docks.length === 0 ? (
        <div className="px-6 py-16 text-center text-[13px] text-slate-500">No hay horarios configurados para esta semana.</div>
      ) : (
        <div className="overflow-x-auto">
          <div className="grid min-w-[1020px]" style={{ gridTemplateColumns: cols }}>
            {/* Cabecera de días */}
            <div className="sticky left-0 z-10 flex items-center justify-center border-b border-r border-slate-200 bg-slate-100 text-[12px] font-bold text-slate-700">Hora</div>
            {days.map((d) => {
              const isToday = d.date === data.today;
              return (
                <div
                  key={d.date}
                  className={cn(
                    "border-b border-r border-slate-200 px-2 py-2 text-center last:border-r-0",
                    isToday ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800",
                  )}
                >
                  <p className="text-[12px] font-bold tracking-wide">{weekdayName(d.date)}</p>
                  <p className={cn("mt-0.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold tabular-nums", isToday ? "text-brand-100" : "text-slate-500")}>
                    {dayMonth(d.date)}
                    <span
                      className={cn(
                        "min-w-5 rounded-full px-1.5 text-[10px] font-bold leading-4",
                        d.booked > 0 ? (isToday ? "bg-white text-brand-700" : "bg-emerald-600 text-white") : isToday ? "bg-brand-500 text-white" : "bg-slate-300 text-slate-600",
                      )}
                      title={`${d.booked} citas`}
                    >
                      {d.booked}
                    </span>
                  </p>
                </div>
              );
            })}

            {/* Filas por franja horaria */}
            {data.slots.map((slot) => (
              <div key={slot.id} className="contents">
                <div className="sticky left-0 z-10 flex items-center justify-center border-b border-r border-slate-200 bg-white px-2 text-center">
                  <p className="text-[12px] font-bold tabular-nums text-slate-900">
                    {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                  </p>
                </div>
                {data.days.map((date) => (
                  <div key={date} className={cn("space-y-1 border-b border-r border-slate-200 p-1.5 last:border-r-0", date === data.today && "bg-brand-50/50")}>
                    {docks.map((dock) => (
                      <div key={dock.id}>{renderCell(index.get(cellKey(date, slot.id, dock.id)), dock, slot, date)}</div>
                    ))}
                  </div>
                ))}
              </div>
            ))}

            {/* Resumen por día */}
            <div className="sticky left-0 z-10 flex flex-col items-center justify-center border-r border-slate-200 bg-slate-50 px-2 py-2.5 text-center">
              <p className="text-xl font-bold tabular-nums text-slate-900">{weekBooked}</p>
              <p className="text-[10px] font-semibold uppercase leading-tight text-slate-500">Citas en la semana</p>
            </div>
            {days.map((d) => (
              <div key={d.date} className="border-r border-slate-200 bg-slate-50 px-2.5 py-2.5 last:border-r-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">
                    <span className="text-sm font-bold tabular-nums text-slate-900">{d.booked}</span> agendadas
                  </p>
                  <span className="text-[11px] font-bold tabular-nums text-slate-700">{d.pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${d.pct}%` }} />
                </div>
                <div className="mt-1.5 space-y-0.5">
                  {d.booked === 0 ? (
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Sin citas</p>
                  ) : staff ? (
                    [...d.byStatus.entries()].map(([s, n]) => (
                      <p key={s} className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-600">
                        <span className={cn("h-1.5 w-1.5 rounded-full", TONE_DOT[STATUS_META[s].tone])} />
                        {n} {STATUS_META[s].label}
                      </p>
                    ))
                  ) : (
                    <p className="text-[10px] font-semibold uppercase text-emerald-700">{d.free} disponibles</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {staff ? (
        <BookingModal selected={selected} onClose={() => setSelected(null)} mode={data.mode} context={data.booking} />
      ) : (
        <ScheduleRequestModal
          selected={selected}
          requests={data.requests ?? []}
          activeRequestId={data.activeRequestId ?? null}
          onClose={() => setSelected(null)}
        />
      )}

      <Modal
        open={!!unblock}
        onClose={() => setUnblock(null)}
        size="sm"
        title="Desbloquear espacio"
        subtitle="El espacio volverá a estar disponible para los proveedores."
        footer={
          <>
            <Button variant="outline" onClick={() => setUnblock(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmUnblock} loading={busy}>
              Desbloquear
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-slate-600">¿Desea retirar el bloqueo de este espacio?</p>
      </Modal>
    </div>
  );
}
