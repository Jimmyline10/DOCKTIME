import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import { STORAGE_BUCKET } from "@/shared/lib/env";
import type { AppointmentDetail, AppointmentFilters, AppointmentStatus } from "../domain/appointment";
import type { SlotCell, SlotState } from "../domain/availability";
import type { BookingInput } from "../domain/schemas";
import type {
  AppointmentReader,
  AppointmentWriter,
  AvailabilityReader,
  DocumentStorage,
  SlotBlockWriter,
} from "../application/ports";
import {
  APPOINTMENT_COLUMNS,
  toAppointment,
  toDocument,
  toHistory,
  type AppointmentRow,
  type DocumentRow,
  type HistoryRow,
} from "./mappers";

/** Adaptador Supabase para lectura/escritura de citas. */
export class SupabaseAppointmentRepository implements AppointmentReader, AppointmentWriter {
  constructor(private readonly sb: SupabaseServerClient) {}

  async list(f: AppointmentFilters) {
    let q = this.sb
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .order("slot_date", { ascending: false })
      .order("start_time", { ascending: true })
      .limit(f.limit ?? 300);
    if (f.from) q = q.gte("slot_date", f.from);
    if (f.to) q = q.lte("slot_date", f.to);
    if (f.status) q = q.eq("status", f.status);
    if (f.companyId) q = q.eq("company_id", f.companyId);
    if (f.search) {
      const s = f.search.replace(/[%,()]/g, "").trim();
      if (s) q = q.or(`code.ilike.%${s}%,vehicle_plate.ilike.%${s}%,driver_name.ilike.%${s}%`);
    }
    const { data, error } = await q.returns<AppointmentRow[]>();
    if (error) throw error;
    return (data ?? []).map(toAppointment);
  }

  async findById(id: string): Promise<AppointmentDetail | null> {
    const { data, error } = await this.sb
      .from("appointments")
      .select(`${APPOINTMENT_COLUMNS}, creator:profiles!appointments_created_by_fkey(full_name)`)
      .eq("id", id)
      .maybeSingle<AppointmentRow & { creator: { full_name: string } | null }>();
    if (error) throw error;
    if (!data) return null;

    const [helpers, docs, history, license] = await Promise.all([
      this.sb.from("appointment_helpers").select("id, full_name, document").eq("appointment_id", id).order("created_at"),
      this.sb
        .from("appointment_documents")
        .select("id, appointment_id, doc_type, doc_number, file_path, file_name, file_size, created_at")
        .eq("appointment_id", id)
        .order("doc_type")
        .returns<DocumentRow[]>(),
      this.sb
        .from("appointment_status_history")
        .select("id, from_status, to_status, note, created_at, changed_by_profile:profiles(full_name)")
        .eq("appointment_id", id)
        .order("created_at", { ascending: true })
        .returns<HistoryRow[]>(),
      // Columna agregada en 0005; si aún no existe, simplemente no se muestra.
      this.sb.from("appointments").select("driver_license").eq("id", id).maybeSingle<{ driver_license: string | null }>(),
    ]);

    return {
      ...toAppointment(data),
      driverLicense: license.error ? null : (license.data?.driver_license ?? null),
      createdByName: data.creator?.full_name ?? null,
      helpers: (helpers.data ?? []).map((h) => ({ id: h.id, fullName: h.full_name, document: h.document })),
      documents: (docs.data ?? []).map(toDocument),
      history: (history.data ?? []).map(toHistory),
    };
  }

  async findDocument(id: string) {
    const { data } = await this.sb
      .from("appointment_documents")
      .select("id, appointment_id, doc_type, doc_number, file_path, file_name, file_size, created_at")
      .eq("id", id)
      .maybeSingle<DocumentRow>();
    return data ? toDocument(data) : null;
  }

  async book(input: BookingInput): Promise<string> {
    const args = {
      p_dock_id: input.dockId,
      p_time_slot_id: input.timeSlotId,
      p_slot_date: input.slotDate,
      p_vehicle_plate: input.vehiclePlate,
      p_driver_name: input.driverName,
      p_driver_document: input.driverDocument ?? "",
      p_pallets_qty: input.palletsQty,
      p_category: input.category,
      p_notes: input.notes ?? "",
      p_helpers: input.helpers.map((h) => ({ full_name: h.fullName, document: h.document ?? null })),
      p_documents: input.documents.map((d) => ({
        doc_type: d.docType,
        doc_number: d.docNumber,
        file_path: d.filePath,
        file_name: d.fileName,
        file_size: d.fileSize,
      })),
      p_company_id: input.companyId ?? null,
    };
    // 0005 agrega p_driver_license. Si aún no se aplicó, se reintenta con la firma anterior
    // y la licencia se conserva en la observación para no perder el dato.
    let { data, error } = await this.sb.rpc("book_appointment", { ...args, p_driver_license: input.driverLicense ?? null });
    if (error && (error.code === "PGRST202" || /p_driver_license/.test(error.message))) {
      const notes = input.driverLicense ? [`Licencia: ${input.driverLicense}`, args.p_notes].filter(Boolean).join(" · ") : args.p_notes;
      ({ data, error } = await this.sb.rpc("book_appointment", { ...args, p_notes: notes }));
    }
    if (error) throw error;
    return data as string;
  }

  async changeStatus(id: string, status: AppointmentStatus, note?: string) {
    const { error } = await this.sb.rpc("change_appointment_status", { p_id: id, p_status: status, p_note: note ?? null });
    if (error) throw error;
  }

  async cancelOwn(id: string, reason: string) {
    const { error } = await this.sb.rpc("cancel_my_appointment", { p_id: id, p_reason: reason });
    if (error) throw error;
  }
}

type AvailabilityRow = {
  slot_date: string;
  time_slot_id: string;
  dock_id: string;
  state: SlotState;
  appointment_id: string | null;
  block_id: string | null;
};

export class SupabaseAvailabilityReader implements AvailabilityReader {
  constructor(private readonly sb: SupabaseServerClient) {}

  async getCells(from: string, to: string): Promise<SlotCell[]> {
    const { data, error } = await this.sb.rpc("get_availability", { p_from: from, p_to: to });
    if (error) throw error;
    return ((data ?? []) as AvailabilityRow[]).map((r) => ({
      date: r.slot_date,
      timeSlotId: r.time_slot_id,
      dockId: r.dock_id,
      state: r.state,
      appointmentId: r.appointment_id,
      blockId: r.block_id,
    }));
  }
}

export class SupabaseSlotBlockWriter implements SlotBlockWriter {
  constructor(private readonly sb: SupabaseServerClient) {}

  async block(input: { date: string; timeSlotId?: string; dockId?: string; reason: string; createdBy: string }) {
    const { error } = await this.sb.from("slot_blocks").insert({
      block_date: input.date,
      time_slot_id: input.timeSlotId ?? null,
      dock_id: input.dockId ?? null,
      reason: input.reason,
      created_by: input.createdBy,
    });
    if (error) throw error;
  }

  async unblock(id: string) {
    const { error } = await this.sb.from("slot_blocks").delete().eq("id", id);
    if (error) throw error;
  }
}

export class SupabaseDocumentStorage implements DocumentStorage {
  constructor(private readonly sb: SupabaseServerClient) {}

  async signedUrl(path: string, expiresInSeconds: number, downloadName?: string) {
    const { data, error } = await this.sb.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(path, expiresInSeconds, downloadName ? { download: downloadName } : undefined);
    if (error || !data) throw error ?? new Error("SIGNED_URL_FAILED");
    return data.signedUrl;
  }
}
