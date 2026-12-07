import type {
  Appointment,
  AppointmentDocument,
  AppointmentStatus,
  DocumentType,
  StatusHistoryEntry,
} from "../domain/appointment";

export type AppointmentRow = {
  id: string;
  code: string;
  company_id: string;
  dock_id: string;
  time_slot_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  vehicle_plate: string;
  driver_name: string;
  driver_document: string | null;
  pallets_qty: number | null;
  category: string | null;
  notes: string | null;
  cancel_reason: string | null;
  created_at: string;
  company?: { business_name: string; ruc: string } | null;
  dock?: { name: string } | null;
};

export const APPOINTMENT_COLUMNS =
  "id, code, company_id, dock_id, time_slot_id, slot_date, start_time, end_time, status, vehicle_plate, driver_name, driver_document, pallets_qty, category, notes, cancel_reason, created_at, company:companies(business_name, ruc), dock:docks(name)";

export function toAppointment(r: AppointmentRow): Appointment {
  return {
    id: r.id,
    code: r.code,
    companyId: r.company_id,
    companyName: r.company?.business_name ?? null,
    companyRuc: r.company?.ruc ?? null,
    dockId: r.dock_id,
    dockName: r.dock?.name ?? null,
    timeSlotId: r.time_slot_id,
    slotDate: r.slot_date,
    startTime: r.start_time,
    endTime: r.end_time,
    status: r.status,
    vehiclePlate: r.vehicle_plate,
    driverName: r.driver_name,
    driverDocument: r.driver_document,
    palletsQty: r.pallets_qty,
    category: r.category,
    notes: r.notes,
    cancelReason: r.cancel_reason,
    createdAt: r.created_at,
  };
}

export type DocumentRow = {
  id: string;
  appointment_id: string;
  doc_type: DocumentType;
  doc_number: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  created_at: string;
};

export function toDocument(r: DocumentRow): AppointmentDocument {
  return {
    id: r.id,
    appointmentId: r.appointment_id,
    docType: r.doc_type,
    docNumber: r.doc_number,
    filePath: r.file_path,
    fileName: r.file_name,
    fileSize: r.file_size,
    createdAt: r.created_at,
  };
}

export type HistoryRow = {
  id: number;
  from_status: AppointmentStatus | null;
  to_status: AppointmentStatus;
  note: string | null;
  created_at: string;
  changed_by_profile?: { full_name: string } | null;
};

export function toHistory(r: HistoryRow): StatusHistoryEntry {
  return {
    id: r.id,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    changedByName: r.changed_by_profile?.full_name ?? null,
    note: r.note,
    createdAt: r.created_at,
  };
}
