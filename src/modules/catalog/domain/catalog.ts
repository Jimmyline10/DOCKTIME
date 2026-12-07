import { z } from "zod";

export interface Dock {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  isActive: boolean;
}

export interface OperationSettings {
  timezone: string;
  workingDays: number[];
  minHoursAhead: number;
  maxDaysAhead: number;
  cancelHoursAhead: number;
  maxFileMb: number;
}

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

export const dockSchema = z.object({
  id: z.uuid().optional(),
  code: z.string().trim().toUpperCase().min(1, "Requerido").max(10),
  name: z.string().trim().min(2, "Requerido").max(60),
  description: z.string().trim().max(200).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Formato HH:MM");
export const timeSlotSchema = z
  .object({ id: z.uuid().optional(), startTime: time, endTime: time })
  .refine((d) => d.endTime > d.startTime, { path: ["endTime"], message: "Debe ser posterior al inicio" });

export const categorySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().toUpperCase().min(2, "Requerido").max(60),
});

export const settingsSchema = z.object({
  workingDays: z.array(z.coerce.number().int().min(1).max(7)).min(1, "Seleccione al menos un día"),
  minHoursAhead: z.coerce.number().int().min(0).max(168),
  maxDaysAhead: z.coerce.number().int().min(1).max(180),
  cancelHoursAhead: z.coerce.number().int().min(0).max(168),
  maxFileMb: z.coerce.number().int().min(1).max(50),
});
