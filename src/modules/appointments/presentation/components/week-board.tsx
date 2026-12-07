"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CalendarCheck2, ChevronLeft, ChevronRight, Clock3, Lock, Plus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { addDays, formatDayMonth, formatShortDate, formatTime, formatWeekdayShort } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Modal } from "@/shared/ui/modal";
import { STATUS_META, type Tone } from "../../domain/appointment";
import { cellKey, indexCells, occupancyRate, summarizeByDay, type SlotCell } from "../../domain/availability";
import { unblockSlotAction } from "../actions";
import { BookingModal, type SelectedSlot } from "./booking-modal";
import type { BoardData, BoardDock, BoardSlot } from "./board-types";

const TONE_CHIP: Record<Tone, string> = {
  blue: "border-accent-500/40 bg-accent-500/12 text-accent-300 hover:bg-accent-500/20",
  amber: "border-amber-500/40 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20",
  violet: "border-violet-500/40 bg-violet-500/12 text-violet-200 hover:bg-violet-500/20",
  green: "border-brand-500/40 bg-brand-500/12 text-brand-200 hover:bg-brand-500/20",
  red: "border-red-500/40 bg-red-500/12 text-red-200 hover:bg-red-500/20",
  slate: "border-slate-500/30 bg-slate-500/10 text-slate-300",
};

function Legend({ mode }: { mode: BoardData["mode"] }) {
  const items =
    mode === "supplier"
      ? [
          ["border-dashed border-brand-500/60 bg-brand-500/10", "Disponible"],
          ["border-accent-500/50 bg-accent-500/20", "Mi cita"],
          ["border-ink-600 bg-ink-800", "No disponible"],
        ]
      : [
          ["border-dashed border-brand-500/60 bg-brand-500/10", "Libre"],
          ["border-accent-500/50 bg-accent-500/20", "Programada"],
          ["border-amber-500/50 bg-amber-500/20", "En portería"],
          ["border-violet-500/50 bg-violet-500/20", "En descarga"],
          ["border-brand-500/50 bg-brand-500/25", "Completada"],
          ["border-red-500/50 bg-red-500/20", "No llegó / Bloqueado"],
        ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map(([cls, label]) => (
        <span key={label} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          <span className={cn("h-3 w-3 rounded-sm border", cls)} />
          {label}
        </span>
      ))}
    </div>
  );
}

export function WeekBoard({ data }: { data: BoardData }) {
  const router = useRouter();
  const [selected, setSelected] = useState<SelectedSlot | null>(null);
  const [dockFilter, setDockFilter] = useState<string>("all");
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
    const base = "flex h-8 w-full items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold uppercase tracking-wide transition";
    if (!cell) return null;

    if (cell.state === "free") {
      return (
        <button
          type="button"
          onClick={() => setSelected({ date, slot, dock })}
          className={cn(base, "group border-dashed border-brand-500/45 bg-brand-500/[0.06] text-brand-300 hover:border-brand-400 hover:bg-brand-500/15 hover:text-brand-200")}
          title={`Reservar ${dock.name}`}
        >
          <Plus className="h-3.5 w-3.5 shrink-0 transition group-hover:rotate-90" />
          <span className="truncate">{dock.code} · Libre</span>
        </button>
      );
    }

    if (cell.state === "mine" && cell.appointmentId && !staff) {
      return (
        <Link href={`/citas/${cell.appointmentId}`} className={cn(base, "border-accent-500/50 bg-accent-500/15 text-accent-300 hover:bg-accent-500/25")}>
          <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{dock.code} · Mi cita</span>
        </Link>
      );
    }

    if (staff && cell.appointmentId) {
      const a = data.appointments[cell.appointmentId];
      const tone = a ? STATUS_META[a.status].tone : "blue";
      return (
        <Link
          href={`/citas/${cell.appointmentId}`}
          className={cn(base, TONE_CHIP[tone])}
          title={a ? `${a.code} · ${a.companyName} · ${a.vehiclePlate} · ${STATUS_META[a.status].label}` : undefined}
        >
          <span className="shrink-0 opacity-70">{dock.code}</span>
          <span className="truncate">{a?.companyName ?? "Ocupado"}</span>
          {a?.palletsQty != null && <span className="ml-auto shrink-0 tabular-nums opacity-70">{a.palletsQty}P</span>}
        </Link>
      );
    }

    if (cell.state === "blocked") {
      return staff && cell.blockId ? (
        <button
          type="button"
          onClick={() => setUnblock(cell.blockId)}
          className={cn(base, "border-red-500/30 bg-[repeating-linear-gradient(45deg,rgb(239_68_68/0.08)_0,rgb(239_68_68/0.08)_6px,transparent_6px,transparent_12px)] text-red-300/80 hover:border-red-400/60")}
        >
          <Ban className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{dock.code} · Bloqueado</span>
        </button>
      ) : (
        <div className={cn(base, "border-ink-700 bg-ink-800/50 text-slate-600")}>
          <Lock className="h-3 w-3 shrink-0" />
          <span className="truncate">{dock.code} · No disponible</span>
        </div>
      );
    }

    if (cell.state === "taken") {
      return (
        <div className={cn(base, "border-ink-700 bg-ink-800/50 text-slate-600")}>
          <Lock className="h-3 w-3 shrink-0" />
          <span className="truncate">{dock.code} · No disponible</span>
        </div>
      );
    }

    return (
      <div className={cn(base, "border-transparent bg-ink-900/40 text-slate-700")}>
        <Clock3 className="h-3 w-3 shrink-0" />
        <span className="truncate">{dock.code} · —</span>
      </div>
    );
  }

  const weekEnd = addDays(data.weekStart, 6);

  return (
    <div className="surface overflow-hidden">
      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-700 px-5 py-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => go(addDays(data.weekStart, -7))} aria-label="Semana anterior">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-[190px] rounded-lg border border-ink-600 bg-ink-900 px-4 py-2 text-center">
            <p className="label-caps !text-[10px]">Semana</p>
            <p className="text-sm font-bold tabular-nums text-white">
              {formatShortDate(data.weekStart)} — {formatShortDate(weekEnd)}
            </p>
          </div>
          <Button variant="outline" size="icon" onClick={() => go(addDays(data.weekStart, 7))} aria-label="Semana siguiente">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => router.push("/agenda")} className="ml-1">
            Hoy
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-ink-600 bg-ink-900 px-3 py-1.5 text-xs">
            <span className="text-slate-400">ESPACIOS LIBRES </span>
            <span className="font-bold tabular-nums text-brand-300">{freeCount}</span>
          </div>
          {staff && (
            <div className="flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-900 px-3 py-1.5 text-xs">
              <span className="text-slate-400">OCUPACIÓN</span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-700">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent-500" style={{ width: `${occupancy}%` }} />
              </div>
              <span className="font-bold tabular-nums text-white">{occupancy}%</span>
            </div>
          )}
          <select
            value={dockFilter}
            onChange={(e) => setDockFilter(e.target.value)}
            className="h-9 rounded-lg border border-ink-600 bg-ink-900 px-3 text-xs font-semibold uppercase tracking-wide text-slate-200 focus:border-accent-400 focus:outline-none [&>option]:bg-ink-850"
          >
            <option value="all">Todos los espacios</option>
            {data.docks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="border-b border-ink-700 bg-ink-900/40 px-5 py-3">
        <Legend mode={data.mode} />
      </div>

      {data.days.length === 0 || data.slots.length === 0 || data.docks.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-slate-400">
          No hay horarios configurados para esta semana.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div
            className="grid min-w-[980px]"
            style={{ gridTemplateColumns: `110px repeat(${data.days.length}, minmax(150px, 1fr))` }}
          >
            {/* Cabecera */}
            <div className="sticky left-0 z-10 border-b border-r border-ink-700 bg-ink-850 px-3 py-3">
              <p className="label-caps !text-[10px]">Horario</p>
            </div>
            {data.days.map((d) => {
              const s = daySummary.get(d);
              const isToday = d === data.today;
              return (
                <div key={d} className={cn("border-b border-r border-ink-700 px-3 py-3 text-center", isToday ? "bg-brand-500/[0.07]" : "bg-ink-850")}>
                  <p className={cn("text-[11px] font-bold tracking-[0.12em]", isToday ? "text-brand-300" : "text-slate-400")}>{formatWeekdayShort(d)}</p>
                  <p className="text-sm font-extrabold uppercase text-white">{formatDayMonth(d)}</p>
                  <span
                    className={cn(
                      "mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                      (s?.free ?? 0) > 0 ? "bg-brand-500/15 text-brand-300" : "bg-ink-700 text-slate-500",
                    )}
                  >
                    {s?.free ?? 0} libres
                  </span>
                </div>
              );
            })}

            {/* Cuerpo */}
            {data.slots.map((slot) => (
              <div key={slot.id} className="contents">
                <div className="sticky left-0 z-10 flex flex-col justify-center border-b border-r border-ink-700 bg-ink-850 px-3 py-3">
                  <p className="font-mono text-sm font-bold tabular-nums text-white">{formatTime(slot.startTime)}</p>
                  <p className="font-mono text-[11px] tabular-nums text-slate-500">{formatTime(slot.endTime)}</p>
                </div>
                {data.days.map((date) => (
                  <div key={date} className={cn("space-y-1.5 border-b border-r border-ink-700/70 p-2", date === data.today && "bg-brand-500/[0.03]")}>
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
        <p className="text-sm text-slate-300">¿Desea retirar el bloqueo de este espacio?</p>
      </Modal>
    </div>
  );
}
