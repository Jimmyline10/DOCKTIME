import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import type { DocKind, DocStatus, OwnerKind, RequestStatus, VehicleKind, VisitorType } from "../domain/catalog";

/* Todas las consultas usan la sesión del usuario: RLS decide qué puede ver cada rol. */

export interface RequestSummary {
  id: string;
  code: string;
  status: RequestStatus;
  motive: string;
  category: string;
  purchaseOrder: string;
  palletsQty: number;
  createdAt: string;
  submittedAt: string | null;
  companyName: string;
  ruc: string;
  appointmentId: string | null;
  docs: { total: number; approved: number; rejected: number; inReview: number };
}

export interface RequestVisitor {
  id: string;
  dni: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  visitorType: VisitorType;
  isMain: boolean;
}
export interface RequestVehicle {
  id: string;
  plate: string;
  vehicleKind: VehicleKind;
  driverId: string | null;
}
export interface RequestDocument {
  id: string;
  ownerKind: OwnerKind;
  visitorId: string | null;
  vehicleId: string | null;
  docKind: DocKind;
  docNumber: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: DocStatus;
  rejectReason: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
}
export interface RequestEvent {
  id: number;
  action: string;
  note: string | null;
  createdAt: string;
  actorName: string | null;
}
export interface RequestDetail extends RequestSummary {
  companyId: string;
  cargoType: "normal" | "peligrosa";
  unitType: string;
  weightKg: number;
  packagesQty: number;
  description: string | null;
  observation: string | null;
  reviewedAt: string | null;
  appointmentCode: string | null;
  visitors: RequestVisitor[];
  vehicles: RequestVehicle[];
  documents: RequestDocument[];
  events: RequestEvent[];
  missing: string[];
}

type Row = {
  id: string;
  code: string;
  status: RequestStatus;
  motive: string;
  category: string;
  purchase_order: string;
  pallets_qty: number;
  created_at: string;
  submitted_at: string | null;
  appointment_id: string | null;
  company: { business_name: string; ruc: string } | null;
  request_documents: { status: DocStatus }[];
};

const SUMMARY_COLUMNS =
  "id, code, status, motive, category, purchase_order, pallets_qty, created_at, submitted_at, appointment_id, company:companies(business_name, ruc), request_documents(status)";

function toSummary(r: Row): RequestSummary {
  const docs = r.request_documents ?? [];
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    motive: r.motive,
    category: r.category,
    purchaseOrder: r.purchase_order,
    palletsQty: r.pallets_qty,
    createdAt: r.created_at,
    submittedAt: r.submitted_at,
    companyName: r.company?.business_name ?? "—",
    ruc: r.company?.ruc ?? "—",
    appointmentId: r.appointment_id,
    docs: {
      total: docs.length,
      approved: docs.filter((d) => d.status === "approved").length,
      rejected: docs.filter((d) => d.status === "rejected").length,
      inReview: docs.filter((d) => d.status === "in_review").length,
    },
  };
}

export async function listRequests(filter: { status?: RequestStatus; q?: string } = {}): Promise<RequestSummary[]> {
  const sb = await createSupabaseServerClient();
  let q = sb.from("appointment_requests").select(SUMMARY_COLUMNS).order("created_at", { ascending: false }).limit(300);
  if (filter.status) q = q.eq("status", filter.status);
  if (filter.q) {
    const term = filter.q.replace(/[^A-Za-z0-9 -]/g, "").trim().toUpperCase();
    if (term) q = q.or(`code.ilike.%${term}%,purchase_order.ilike.%${term}%`);
  }
  const { data, error } = await q.returns<Row[]>();
  if (error) throw error;
  return (data ?? []).map(toSummary);
}

/** Solicitudes aprobadas (listas para elegir cupo) de la empresa del usuario. */
export async function listApprovedRequests(): Promise<{ id: string; code: string; purchaseOrder: string }[]> {
  const sb = await createSupabaseServerClient();
  const { data } = await sb
    .from("appointment_requests")
    .select("id, code, purchase_order")
    .eq("status", "approved")
    .order("created_at", { ascending: true });
  return (data ?? []).map((r: { id: string; code: string; purchase_order: string }) => ({ id: r.id, code: r.code, purchaseOrder: r.purchase_order }));
}

export const getRequest = cache(async (id: string): Promise<RequestDetail | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sb = await createSupabaseServerClient();
  const { data: r, error } = await sb
    .from("appointment_requests")
    .select(
      `${SUMMARY_COLUMNS}, company_id, cargo_type, unit_type, weight_kg, packages_qty, description, observation, reviewed_at, appointment:appointments!appointment_requests_appointment_id_fkey(code)`,
    )
    .eq("id", id)
    .maybeSingle<
      Row & {
        company_id: string;
        cargo_type: "normal" | "peligrosa";
        unit_type: string;
        weight_kg: number;
        packages_qty: number;
        description: string | null;
        observation: string | null;
        reviewed_at: string | null;
        appointment: { code: string } | null;
      }
    >();
  if (error) throw error;
  if (!r) return null;

  const [visitors, vehicles, documents, events, missing] = await Promise.all([
    sb.from("request_visitors").select("id, dni, full_name, phone, email, visitor_type, is_main").eq("request_id", id).order("created_at"),
    sb.from("request_vehicles").select("id, plate, vehicle_kind, driver_id").eq("request_id", id).order("created_at"),
    sb
      .from("request_documents")
      .select("id, owner_kind, visitor_id, vehicle_id, doc_kind, doc_number, file_name, file_size, mime_type, status, reject_reason, uploaded_at, reviewed_at")
      .eq("request_id", id)
      .order("uploaded_at"),
    sb.from("request_events").select("id, action, note, created_at, actor:profiles(full_name)").eq("request_id", id).order("created_at"),
    sb.rpc("request_missing_items", { p_id: id }),
  ]);

  return {
    ...toSummary(r),
    companyId: r.company_id,
    cargoType: r.cargo_type,
    unitType: r.unit_type,
    weightKg: Number(r.weight_kg),
    packagesQty: r.packages_qty,
    description: r.description,
    observation: r.observation,
    reviewedAt: r.reviewed_at,
    appointmentCode: r.appointment?.code ?? null,
    visitors: (visitors.data ?? []).map((v: Record<string, unknown>) => ({
      id: v.id as string,
      dni: v.dni as string,
      fullName: v.full_name as string,
      phone: (v.phone as string) ?? null,
      email: (v.email as string) ?? null,
      visitorType: v.visitor_type as VisitorType,
      isMain: Boolean(v.is_main),
    })),
    vehicles: (vehicles.data ?? []).map((v: Record<string, unknown>) => ({
      id: v.id as string,
      plate: v.plate as string,
      vehicleKind: v.vehicle_kind as VehicleKind,
      driverId: (v.driver_id as string) ?? null,
    })),
    documents: (documents.data ?? []).map((d: Record<string, unknown>) => ({
      id: d.id as string,
      ownerKind: d.owner_kind as OwnerKind,
      visitorId: (d.visitor_id as string) ?? null,
      vehicleId: (d.vehicle_id as string) ?? null,
      docKind: d.doc_kind as DocKind,
      docNumber: (d.doc_number as string) ?? null,
      fileName: d.file_name as string,
      fileSize: d.file_size as number,
      mimeType: d.mime_type as string,
      status: d.status as DocStatus,
      rejectReason: (d.reject_reason as string) ?? null,
      uploadedAt: d.uploaded_at as string,
      reviewedAt: (d.reviewed_at as string) ?? null,
    })),
    events: (events.data ?? []).map((e: Record<string, unknown>) => ({
      id: e.id as number,
      action: e.action as string,
      note: (e.note as string) ?? null,
      createdAt: e.created_at as string,
      actorName: (e.actor as { full_name: string } | null)?.full_name ?? null,
    })),
    // Si la verificación falla, no se permite enviar (se muestra un aviso en lugar de una lista vacía).
    missing: missing.error ? ["No se pudo verificar los requisitos. Actualice la página e intente nuevamente."] : ((missing.data as string[] | null) ?? []),
  };
});
