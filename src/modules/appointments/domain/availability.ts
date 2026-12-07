export type SlotState = "free" | "taken" | "mine" | "blocked" | "past";

export interface SlotCell {
  date: string;
  timeSlotId: string;
  dockId: string;
  state: SlotState;
  appointmentId: string | null;
  blockId: string | null;
}

export const cellKey = (date: string, timeSlotId: string, dockId: string) => `${date}|${timeSlotId}|${dockId}`;

export function indexCells(cells: SlotCell[]): Map<string, SlotCell> {
  return new Map(cells.map((c) => [cellKey(c.date, c.timeSlotId, c.dockId), c]));
}

export interface DaySummary {
  date: string;
  free: number;
  total: number;
}

export function summarizeByDay(cells: SlotCell[]): Map<string, DaySummary> {
  const out = new Map<string, DaySummary>();
  for (const c of cells) {
    const s = out.get(c.date) ?? { date: c.date, free: 0, total: 0 };
    s.total += 1;
    if (c.state === "free") s.free += 1;
    out.set(c.date, s);
  }
  return out;
}

/** Porcentaje de ocupación sobre los espacios reservables (excluye bloqueados). */
export function occupancyRate(cells: SlotCell[]): number {
  const usable = cells.filter((c) => c.state !== "blocked");
  if (usable.length === 0) return 0;
  const used = usable.filter((c) => c.state === "taken" || c.state === "mine").length;
  return Math.round((used / usable.length) * 100);
}
