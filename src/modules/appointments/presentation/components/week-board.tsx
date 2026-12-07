"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CalendarCheck2, ChevronLeft, ChevronRight, Lock, Plus, Truck } from "lucide-react";
import { capitalize, cn } from "@/shared/lib/utils";
import { addDays, formatDayMonth, formatShortDate, formatTime, formatWeekdayShort } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Modal } from "@/shared/ui/modal";
import { STATUS_META, type Tone } from "../../domain/appointment";
import { cellKey, indexCells, occupancyRate, summarizeByDay, type SlotCell } from "../../domain/availability";
import { unblockSlotAction } from "../actions";
import { BookingModal, type SelectedSlot } from "./booking-modal";
import type { BoardData, BoardDock, BoardSlot } from "./board-types";

/** Chips de cita: fondo suave + borde izquierdo de color por estado (convención de planificadores ERP). */
const TONE_CHIP: Record<Tone, string> = {
  blue: "border-l-brand-500 bg-brand-50 text-brand-900 hover:bg-brand-100",
  amber: "border-l-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100",
  violet: "border-l-violet-500 bg-violet-50 text-violet-900 hover:bg-violet-100",
  green: "border-l-emerald-500 bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  red: "border-l-red-500 bg-red-50 text-red-900 hover:bg-red-100",
  slate: "border-l-slate-400 bg-slate-100 text-slate-600",
};

const TONE_BADGE: Record<Tone, string> = {
  blue: "bg-brand-600 text-white",
  amber: "bg-amber-500 text-white",
  violet: "bg-violet-600 text-white",
  green: "bg-emerald-600 text-white",
  red: "bg-red-600 text-white",
  slate: "bg-slate-400 text-white",
};

/** Número de andén dentro de la tarjeta de la celda. */
function DockBadge({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1 font-mono text-[12px] font-bold", className)}>
      {code}
    </span>
  );
}

type View = "all" | "free" | "busy";
const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "free", label: "Disponibles" },
  { value: "busy", label: "Ocupados" },
];

function Legend({ mode }: { mode: BoardData["mode"] }) {
  const items =
    mode === "supplier"
      ? [
          ["border border-dashed border-emerald-400 bg-emerald-50", "Disponible (clic en + para reservar)"],
          ["border-l-4 border-l-brand-600 bg-brand-50", "Mi cita"],
          ["bg-slate-200", "No disponible"],
        ]
      : [
          ["border border-dashed border-emerald-400 bg-emerald-50", "Libre"],
          ["border-l-4 border-l-brand-500 bg-brand-50", "Programada"],
          ["border-l-4 border-l-amber-500 bg-amber-50", "En portería"],
          ["border-l-4 border-l-violet-500 bg-violet-50", "En descarga"],
          ["border-l-4 border-l-emerald-500 bg-emerald-50", "Completada"],
          ["border-l-4 border-l-red-500 bg-red-50", "No llegó / Bloqueado"],
        ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Leyenda</span>
      {items.map(([cls, label]) => (
        <span key={label} className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
          <span className={cn("h-4 w-6 rounded", cls)} />
          {label}
        </span>
      ))}
      <span className="flex items-center gap-2 text-[13px] text-slate-500">
        <span className="flex h-5 min-w-5 items-center justify-center rounded bg-slate-700 px-1 font-mono text-[10px] font-bold text-white">A1</span>
        Código de andén
      </span>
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

  const index = useMemo(() => indexCells(data.cells), [data.cells]);
  const daySummary = useMemo(() => summarizeByDay(data.cells), [data.cells]);
  const occupancy = useMemo(() => occupancyRate(data.cells), [data.cells]);
  const freeCount = data.cells.filter((c) => c.state === "free").length;
  const docks = dockFilter === "all" ? data.docks : data.docks.filter((d) => d.id === dockFilter);
  const staff = data.mode === "staff";

  const go = (week: string) => router.push(`/agenda?semana=${week}`);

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

  function renderChip(cell: SlotCell | undefined, dock: BoardDock, slot: BoardSlot, date: string) {
    if (!cell) return null;
    const visible =
      view === "all" ||
      (view === "free" && cell.state === "free") ||
      (view === "busy" && (cell.state === "taken" || cell.state === "mine" || !!cell.appointmentId));
    if (!visible) return null;

    const base = "flex min-h-[44px] w-full items-center gap-2 rounded-md px-1.5 py-1 text-left transition-all";

    if (cell.state === "free") {
      return (
        <button
          type="button"
          onClick={() => setSelected({ date, slot, dock })}
          className={cn(
            base,
            "group border border-dashed border-emerald-300 bg-white hover:-translate-y-px hover:border-solid hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-sm",
          )}
          title={`Reservar ${dock.name} · ${formatTime(slot.startTime)}`}
          aria-label={`Reservar ${dock.name} el ${date} a las ${formatTime(slot.startTime)}`}
        >
          <DockBadge code={dock.code} className="bg-emerald-100 text-emerald-800" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[12px] font-semibold text-emerald-800">Disponible</span>
            <span className="block truncate text-[11px] text-emerald-700/70">{dock.name}</span>
          </span>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition group-hover:scale-110">
            <Plus className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        </button>
      );
    }

    if (cell.state === "mine" && cell.appointmentId && !staff) {
      return (
        <Link href={`/citas/${cell.appointmentId}`} className={cn(base, "border-l-4 border-l-brand-600 bg-brand-50 hover:bg-brand-100 hover:shadow-sm")}>
          <DockBadge code={dock.code} className="bg-brand-600 text-white" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[12px] font-semibold text-brand-900">Mi cita</span>
            <span className="block truncate text-[11px] text-brand-700">Ver detalle</span>
          </span>
          <CalendarCheck2 className="h-4 w-4 shrink-0 text-brand-600" />
        </Link>
      );
    }

    if (staff && cell.appointmentId) {
      const a = data.appointments[cell.appointmentId];
      const tone = a ? STATUS_META[a.status].tone : "blue";
      return (
        <Link
          href={`/citas/${cell.appointmentId}`}
          className={cn(base, "border-l-4 hover:shadow-sm", TONE_CHIP[tone])}
          title={a ? `${a.code} · ${a.companyName} · ${a.vehiclePlate} · ${STATUS_META[a.status].label}` : undefined}
        >
          <DockBadge code={dock.code} className={TONE_BADGE[tone]} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[12px] font-semibold">{a?.companyName ?? "Ocupado"}</span>
            <span className="flex items-center gap-1 truncate text-[11px] opacity-80">
              <Truck className="h-3 w-3 shrink-0" />
              <span className="truncate">{a ? `${a.vehiclePlate} · ${STATUS_META[a.status].label}` : "Reservado"}</span>
            </span>
          </span>
          {a?.palletsQty != null && <span className="shrink-0 self-start text-[10px] font-semibold tabular-nums opacity-70">{a.palletsQty} pal.</span>}
        </Link>
      );
    }

    if (cell.state === "blocked" && staff && cell.blockId) {
      return (
        <button
          type="button"
          onClick={() => setUnblock(cell.blockId)}
          className={cn(
            base,
            "border-l-4 border-l-red-400 bg-[repeating-linear-gradient(45deg,rgb(254_226_226)_0,rgb(254_226_226)_5px,rgb(254_242_242)_5px,rgb(254_242_242)_10px)] text-red-800 hover:brightness-95",
          )}
          title="Clic para desbloquear"
        >
          <DockBadge code={dock.code} className="bg-red-100 text-red-700" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[12px] font-semibold">Bloqueado</span>
            <span className="block truncate text-[11px] opacity-75">Clic para liberar</span>
          </span>
          <Ban className="h-4 w-4 shrink-0" />
        </button>
      );
    }

    if (cell.state === "blocked" || cell.state === "taken") {
      return (
        <div className={cn(base, "bg-slate-100 text-slate-400")}>
          <DockBadge code={dock.code} className="bg-slate-200 text-slate-500" />
          <span className="min-w-0 flex-1 truncate text-[12px] font-medium">No disponible</span>
          <Lock className="h-3.5 w-3.5 shrink-0" />
        </div>
      );
    }

    return null;
  }

  const weekEnd = addDays(data.weekStart, 6);

  return (
    <div className="surface overflow-hidden">
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-md border border-slate-300 bg-white shadow-[var(--shadow-xs)]">
            <button
              type="button"
              onClick={() => go(addDays(data.weekStart, -7))}
              className="flex h-9 w-9 items-center justify-center rounded-l-md text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              aria-label="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="h-9 border-x border-slate-200 px-3 text-[13px] font-medium leading-9 tabular-nums text-slate-900">
              {formatShortDate(data.weekStart)} – {formatShortDate(weekEnd)}
            </span>
            <button
              type="button"
              onClick={() => go(addDays(data.weekStart, 7))}
              className="flex h-9 w-9 items-center justify-center rounded-r-md text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              aria-label="Semana siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button variant="outline" onClick={() => router.push("/agenda")}>
            Hoy
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div role="radiogroup" aria-label="Mostrar" className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                role="radio"
                aria-checked={view === v.value}
                onClick={() => setView(v.value)}
                className={cn(
                  "h-8 rounded px-3 text-[13px] font-medium transition",
                  view === v.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div className="text-[13px] text-slate-500">
            Espacios libres: <span className="font-semibold tabular-nums text-emerald-700">{freeCount}</span>
          </div>
          {staff && (
            <div className="flex items-center gap-2 text-[13px] text-slate-500">
              Ocupación
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${occupancy}%` }} />
              </div>
              <span className="font-semibold tabular-nums text-slate-900">{occupancy}%</span>
            </div>
          )}
          <div className="relative">
            <select
              value={dockFilter}
              onChange={(e) => setDockFilter(e.target.value)}
              className="h-9 appearance-none rounded-md border border-slate-300 bg-white pl-3 pr-8 text-[13px] text-slate-700 shadow-[var(--shadow-xs)] focus:border-brand-500 focus:outline-none focus:ring-[3px] focus:ring-brand-500/15"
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

      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <Legend mode={data.mode} />
      </div>

      {data.days.length === 0 || data.slots.length === 0 || data.docks.length === 0 ? (
        <div className="px-6 py-16 text-center text-[13px] text-slate-500">No hay horarios configurados para esta semana.</div>
      ) : (
        <div className="overflow-x-auto">
          <div className="grid min-w-[1100px]" style={{ gridTemplateColumns: `92px repeat(${data.days.length}, minmax(180px, 1fr))` }}>
            {/* Cabecera */}
            <div className="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-3 py-2.5">
              <p className="label-caps">Hora</p>
            </div>
            {data.days.map((d) => {
              const s = daySummary.get(d);
              const isToday = d === data.today;
              return (
                <div
                  key={d}
                  className={cn(
                    "border-b border-r border-slate-200 px-3 py-2.5 last:border-r-0",
                    isToday ? "bg-brand-50 shadow-[inset_0_2px_0_var(--color-brand-600)]" : "bg-slate-50",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="leading-tight">
                      <p className={cn("text-[11px] font-semibold uppercase tracking-wider", isToday ? "text-brand-600" : "text-slate-500")}>
                        {capitalize(formatWeekdayShort(d).toLowerCase())}
                      </p>
                      <p className={cn("text-base font-bold tabular-nums", isToday ? "text-brand-700" : "text-slate-900")}>{formatDayMonth(d)}</p>
                    </div>
                    {isToday && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Hoy</span>}
                  </div>
                  <div className="mt-1.5 flex gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                        (s?.free ?? 0) > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-500",
                      )}
                    >
                      {s?.free ?? 0} libres
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Cuerpo */}
            {data.slots.map((slot) => (
              <div key={slot.id} className="contents">
                <div className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-2">
                  <p className="text-sm font-bold tabular-nums text-slate-900">{formatTime(slot.startTime)}</p>
                  <p className="text-xs tabular-nums text-slate-400">{formatTime(slot.endTime)}</p>
                </div>
                {data.days.map((date) => (
                  <div key={date} className={cn("space-y-1.5 border-b border-r border-slate-200 p-2 last:border-r-0", date === data.today && "bg-brand-50/40")}>
                    {docks.map((dock) => (
                      <div key={dock.id}>{renderChip(index.get(cellKey(date, slot.id, dock.id)), dock, slot, date)}</div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <BookingModal selected={selected} onClose={() => setSelected(null)} mode={data.mode} context={data.booking} />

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
