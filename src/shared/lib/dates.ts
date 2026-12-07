/**
 * Utilidades de fecha basadas en cadenas ISO "YYYY-MM-DD".
 * Trabajar con fechas "de calendario" (sin hora) evita errores de zona horaria.
 */
export const APP_TIMEZONE = "America/Lima";

const DAY_MS = 86_400_000;

function toUTC(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isISODate(value: string | undefined | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUTC(value).getTime());
}

export function todayISO(timeZone = APP_TIMEZONE, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(iso: string, days: number): string {
  return fromUTC(new Date(toUTC(iso).getTime() + days * DAY_MS));
}

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export function isoWeekday(iso: string): number {
  const d = toUTC(iso).getUTCDay();
  return d === 0 ? 7 : d;
}

export function startOfWeek(iso: string): string {
  return addDays(iso, 1 - isoWeekday(iso));
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", ...options }).format(toUTC(iso));

/** "martes 08 dic 2026" */
export function formatLongDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("es-PE", {
    timeZone: "UTC",
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(toUTC(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value.replace(".", "") ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}`;
}

/** "08/12/2026" */
export function formatShortDate(iso: string): string {
  return fmt(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** "LUN" */
export function formatWeekdayShort(iso: string): string {
  return fmt(iso, { weekday: "short" }).replace(".", "").toUpperCase();
}

/** "08 dic" */
export function formatDayMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", day: "2-digit", month: "short" }).formatToParts(toUTC(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value.replace(".", "") ?? "";
  return `${get("day")} ${get("month")}`;
}

/** "08:00:00" → "08:00" */
export function formatTime(time: string): string {
  return time.slice(0, 5);
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: APP_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(typeof value === "string" ? new Date(value) : value);
}
