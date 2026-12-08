export const APPOINTMENT_STATUSES = ["scheduled", "arrived", "unloading", "completed", "no_show", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type Tone = "blue" | "amber" | "violet" | "green" | "red" | "slate";

export const STATUS_META: Record<AppointmentStatus, { label: string; tone: Tone; actionLabel: string }> = {
  scheduled: { label: "Programada", tone: "blue", actionLabel: "Programar" },
  arrived: { label: "En portería", tone: "amber", actionLabel: "Registrar llegada" },
  unloading: { label: "En descarga", tone: "violet", actionLabel: "Iniciar descarga" },
  completed: { label: "Completada", tone: "green", actionLabel: "Finalizar recepción" },
  no_show: { label: "No llegó", tone: "red", actionLabel: "Marcar no llegó" },
  cancelled: { label: "Cancelada", tone: "slate", actionLabel: "Cancelar cita" },
};

/**
 * Máquina de estados de la cita (espejo de la regla en base de datos).
 * Para agregar un estado nuevo basta con extender este mapa (OCP).
 */
export const STATUS_TRANSITIONS: Readonly<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  scheduled: ["arrived", "no_show", "cancelled"],
  arrived: ["unloading", "completed", "cancelled"],
  unloading: ["completed"],
  completed: [],
  no_show: [],
  cancelled: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isActiveStatus(status: AppointmentStatus): boolean {
  return status !== "cancelled";
}

export type DocumentType = "invoice" | "guide";
export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  invoice: "Factura",
  guide: "Guía de remisión",
};

export interface Appointment {
  id: string;
  code: string;
  companyId: string;
  companyName: string | null;
  companyRuc: string | null;
  dockId: string;
  dockName: string | null;
  timeSlotId: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  vehiclePlate: string;
  driverName: string;
  driverDocument: string | null;
  palletsQty: number | null;
  category: string | null;
  notes: string | null;
  cancelReason: string | null;
  createdAt: string;
}

export interface AppointmentHelper {
  id: string;
  fullName: string;
  document: string | null;
}

export interface AppointmentDocument {
  id: string;
  appointmentId: string;
  docType: DocumentType;
  docNumber: string;
  filePath: string;
  fileName: string;
  fileSize: number | null;
  createdAt: string;
}

export interface StatusHistoryEntry {
  id: number;
  fromStatus: AppointmentStatus | null;
  toStatus: AppointmentStatus;
  changedByName: string | null;
  note: string | null;
  createdAt: string;
}

export interface AppointmentDetail extends Appointment {
  createdByName: string | null;
  helpers: AppointmentHelper[];
  documents: AppointmentDocument[];
  history: StatusHistoryEntry[];
  driverLicense: string | null;
}

export interface AppointmentFilters {
  from?: string;
  to?: string;
  status?: AppointmentStatus;
  companyId?: string;
  search?: string;
  limit?: number;
}
