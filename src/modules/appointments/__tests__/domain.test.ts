import { describe, expect, it } from "vitest";
import { canTransition, type Appointment } from "../domain/appointment";
import { isValidPlate, normalizePlate } from "../domain/plate";
import { occupancyRate, summarizeByDay, type SlotCell } from "../domain/availability";
import { computeStats } from "../domain/stats";
import { addDays, isoWeekday, startOfWeek, formatLongDate } from "@/shared/lib/dates";

describe("máquina de estados", () => {
  it("permite el flujo normal de recepción", () => {
    expect(canTransition("scheduled", "arrived")).toBe(true);
    expect(canTransition("arrived", "unloading")).toBe(true);
    expect(canTransition("unloading", "completed")).toBe(true);
  });
  it("bloquea transiciones inválidas", () => {
    expect(canTransition("completed", "scheduled")).toBe(false);
    expect(canTransition("cancelled", "arrived")).toBe(false);
    expect(canTransition("scheduled", "completed")).toBe(false);
  });
});

describe("placas", () => {
  it.each([
    ["abc123", "ABC-123"],
    ["a1b-234", "A1B-234"],
    [" abc 123 ", "ABC-123"],
  ])("normaliza %s → %s", (raw, expected) => {
    expect(normalizePlate(raw)).toBe(expected);
    expect(isValidPlate(normalizePlate(raw))).toBe(true);
  });
  it("rechaza placas inválidas", () => {
    expect(isValidPlate(normalizePlate("12"))).toBe(false);
    expect(isValidPlate(normalizePlate("ABCDEFGHIJ"))).toBe(false);
  });
});

describe("disponibilidad", () => {
  const cell = (date: string, state: SlotCell["state"]): SlotCell => ({
    date,
    timeSlotId: "s",
    dockId: Math.random().toString(),
    state,
    appointmentId: null,
    blockId: null,
  });
  it("resume espacios libres por día", () => {
    const s = summarizeByDay([cell("2026-12-08", "free"), cell("2026-12-08", "taken"), cell("2026-12-09", "free")]);
    expect(s.get("2026-12-08")).toEqual({ date: "2026-12-08", free: 1, total: 2 });
  });
  it("calcula ocupación excluyendo bloqueados", () => {
    expect(occupancyRate([cell("d", "taken"), cell("d", "mine"), cell("d", "free"), cell("d", "free"), cell("d", "blocked")])).toBe(50);
    expect(occupancyRate([])).toBe(0);
  });
});

describe("estadísticas", () => {
  const base: Appointment = {
    id: "1", code: "CT-1", companyId: "c", companyName: "X", companyRuc: "1", dockId: "d", dockName: "E1",
    timeSlotId: "t", slotDate: "2026-12-08", startTime: "08:00:00", endTime: "10:00:00", status: "scheduled",
    vehiclePlate: "ABC-123", driverName: "J", driverDocument: null, palletsQty: 10, category: null, notes: null,
    cancelReason: null, createdAt: "",
  };
  it("excluye canceladas de totales y pallets", () => {
    const s = computeStats(
      [base, { ...base, id: "2", status: "cancelled", palletsQty: 99 }, { ...base, id: "3", status: "completed", slotDate: "2026-12-01" }],
      "2026-12-08",
    );
    expect(s.total).toBe(2);
    expect(s.pallets).toBe(20);
    expect(s.today).toBe(1);
    expect(s.upcoming.map((a) => a.id)).toEqual(["1"]);
  });
});

describe("fechas", () => {
  it("calcula inicio de semana (lunes)", () => {
    expect(startOfWeek("2026-12-10")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
    expect(isoWeekday("2026-12-13")).toBe(7);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("formatea en español", () => {
    expect(formatLongDate("2026-12-08")).toMatch(/martes 08 dic 2026/i);
  });
});
