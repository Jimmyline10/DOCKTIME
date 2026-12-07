import type {
  Appointment,
  AppointmentDetail,
  AppointmentDocument,
  AppointmentFilters,
  AppointmentStatus,
} from "../domain/appointment";
import type { SlotCell } from "../domain/availability";
import type { BookingInput } from "../domain/schemas";

/** Lectura de citas (ISP: separada de la escritura). */
export interface AppointmentReader {
  list(filters: AppointmentFilters): Promise<Appointment[]>;
  findById(id: string): Promise<AppointmentDetail | null>;
  findDocument(id: string): Promise<AppointmentDocument | null>;
}

/** Comandos sobre citas. */
export interface AppointmentWriter {
  book(input: BookingInput): Promise<string>;
  changeStatus(id: string, status: AppointmentStatus, note?: string): Promise<void>;
  cancelOwn(id: string, reason: string): Promise<void>;
}

export interface AvailabilityReader {
  getCells(from: string, to: string): Promise<SlotCell[]>;
}

export interface SlotBlockWriter {
  block(input: { date: string; timeSlotId?: string; dockId?: string; reason: string; createdBy: string }): Promise<void>;
  unblock(id: string): Promise<void>;
}

export interface DocumentStorage {
  signedUrl(path: string, expiresInSeconds: number, downloadName?: string): Promise<string>;
}
