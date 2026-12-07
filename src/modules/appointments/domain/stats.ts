import type { Appointment, AppointmentStatus } from "./appointment";

export interface AppointmentStats {
  total: number;
  byStatus: Record<AppointmentStatus, number>;
  pallets: number;
  today: number;
  upcoming: Appointment[];
}

export function computeStats(appointments: Appointment[], today: string, upcomingLimit = 8): AppointmentStats {
  const byStatus: Record<AppointmentStatus, number> = {
    scheduled: 0,
    arrived: 0,
    unloading: 0,
    completed: 0,
    no_show: 0,
    cancelled: 0,
  };
  let pallets = 0;
  let todayCount = 0;
  for (const a of appointments) {
    byStatus[a.status] += 1;
    if (a.status !== "cancelled") {
      pallets += a.palletsQty ?? 0;
      if (a.slotDate === today) todayCount += 1;
    }
  }
  const upcoming = appointments
    .filter((a) => a.slotDate >= today && ["scheduled", "arrived", "unloading"].includes(a.status))
    .sort((a, b) => (a.slotDate + a.startTime).localeCompare(b.slotDate + b.startTime))
    .slice(0, upcomingLimit);

  return { total: appointments.filter((a) => a.status !== "cancelled").length, byStatus, pallets, today: todayCount, upcoming };
}
