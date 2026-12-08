import type { AppointmentStatus } from "../../domain/appointment";
import type { SlotCell } from "../../domain/availability";

export interface BoardDock {
  id: string;
  code: string;
  name: string;
}

export interface BoardSlot {
  id: string;
  startTime: string;
  endTime: string;
}

/** Datos visibles en el tablero SOLO para personal interno. */
export interface StaffAppointmentSummary {
  id: string;
  code: string;
  companyName: string;
  palletsQty: number | null;
  status: AppointmentStatus;
  vehiclePlate: string;
}

export interface BookingContext {
  company: { id: string; businessName: string; ruc: string } | null;
  companies: { id: string; label: string }[];
  categories: string[];
  maxFileMb: number;
}

export interface BoardData {
  mode: "staff" | "supplier";
  weekStart: string;
  today: string;
  days: string[];
  docks: BoardDock[];
  slots: BoardSlot[];
  cells: SlotCell[];
  appointments: Record<string, StaffAppointmentSummary>;
  booking: BookingContext;
  /** Proveedor: solicitudes aprobadas (listas para elegir cupo) y la preseleccionada. */
  requests?: { id: string; code: string; purchaseOrder: string }[];
  activeRequestId?: string | null;
}
