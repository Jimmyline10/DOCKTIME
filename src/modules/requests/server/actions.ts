"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isStaff } from "@/modules/auth/domain/user";
import { notify } from "@/modules/notifications/server";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, type Result } from "@/shared/lib/result";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { getSessionUser } from "@/shared/server/session";
import { REQUEST_BUCKET } from "../domain/catalog";
import { documentSchema, reasonSchema, requestDataSchema, vehicleSchema, visitorSchema } from "../domain/schemas";

const uuid = z.uuid();

function fieldErrors(issues: z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = i.path.join(".") || "_";
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

async function activeUser() {
  const u = await getSessionUser();
  return u && u.status === "active" ? u : null;
}

function dbError(e: unknown, fallback: string): string {
  const raw = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  if (raw.startsWith("REQUEST_INCOMPLETE:")) return `Falta: ${raw.slice("REQUEST_INCOMPLETE:".length).trim()}`;
  return toUserMessage(e, fallback);
}

const refresh = (id?: string) => {
  revalidatePath("/solicitudes");
  if (id) revalidatePath(`/solicitudes/${id}`);
};

/* ------------------------------------------------------------------ Paso 1 · Datos */

export async function createRequestAction(raw: unknown): Promise<Result<{ id: string }>> {
  const user = await activeUser();
  if (!user || isStaff(user) || !user.company) return fail("Solo los proveedores pueden registrar solicitudes.");
  const parsed = requestDataSchema.safeParse(raw);
  if (!parsed.success) return fail("Revise los datos de la solicitud", fieldErrors(parsed.error.issues));
  const d = parsed.data;
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb
    .from("appointment_requests")
    .insert({
      company_id: user.company.id,
      created_by: user.id,
      motive: d.motive,
      category: d.category,
      cargo_type: d.cargoType,
      unit_type: d.unitType,
      weight_kg: d.weightKg,
      packages_qty: d.packagesQty,
      pallets_qty: d.palletsQty,
      description: d.description,
    })
    .select("id")
    .single();
  if (error || !data) return fail(dbError(error, "No se pudo registrar la solicitud."));
  refresh();
  return ok({ id: data.id as string });
}

export async function updateRequestDataAction(id: string, raw: unknown): Promise<Result> {
  const user = await activeUser();
  if (!user || !uuid.safeParse(id).success) return fail("Solicitud inválida");
  const parsed = requestDataSchema.safeParse(raw);
  if (!parsed.success) return fail("Revise los datos de la solicitud", fieldErrors(parsed.error.issues));
  const d = parsed.data;
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb
    .from("appointment_requests")
    .update({
      motive: d.motive,
      category: d.category,
      cargo_type: d.cargoType,
      unit_type: d.unitType,
      weight_kg: d.weightKg,
      packages_qty: d.packagesQty,
      pallets_qty: d.palletsQty,
      description: d.description,
    })
    .eq("id", id)
    .select("id");
  if (error) return fail(dbError(error, "No se pudieron guardar los cambios."));
  if (!data?.length) return fail(toUserMessage("REQUEST_NOT_EDITABLE"));
  refresh(id);
  return ok(undefined);
}

/* ------------------------------------------------------------------ Paso 2 · Visitantes y vehículos */

export async function addVisitorAction(raw: unknown): Promise<Result> {
  const user = await activeUser();
  if (!user) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const parsed = visitorSchema.safeParse(raw);
  if (!parsed.success) return fail("Revise los datos del visitante", fieldErrors(parsed.error.issues));
  const v = parsed.data;
  const sb = await createSupabaseServerClient();
  if (v.isMain) await sb.from("request_visitors").update({ is_main: false }).eq("request_id", v.requestId);
  const { data: created, error } = await sb
    .from("request_visitors")
    .insert({
      request_id: v.requestId,
      dni: v.dni,
      full_name: v.fullName.toUpperCase(),
      phone: v.phone,
      email: v.email,
      visitor_type: v.visitorType,
      is_main: v.isMain,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !created) return fail(dbError(error, "No se pudo agregar el visitante."));
  // Conductor nuevo: se asigna solo a los vehículos que aún no tienen conductor.
  if (v.visitorType === "driver") {
    await sb
      .from("request_vehicles")
      .update({ driver_id: created.id })
      .eq("request_id", v.requestId)
      .eq("vehicle_kind", "vehiculo")
      .is("driver_id", null);
  }
  refresh(v.requestId);
  return ok(undefined);
}

export async function removeVisitorAction(requestId: string, visitorId: string): Promise<Result> {
  if (!uuid.safeParse(requestId).success || !uuid.safeParse(visitorId).success) return fail("Datos inválidos");
  const sb = await createSupabaseServerClient();
  const files = await sb.from("request_documents").select("file_path").eq("visitor_id", visitorId);
  const { data, error } = await sb.from("request_visitors").delete().eq("id", visitorId).eq("request_id", requestId).select("id");
  if (error || !data?.length) return fail(dbError(error, toUserMessage("REQUEST_NOT_EDITABLE")));
  const paths = (files.data ?? []).map((f: { file_path: string }) => f.file_path);
  if (paths.length) await sb.storage.from(REQUEST_BUCKET).remove(paths);
  refresh(requestId);
  return ok(undefined);
}

/**
 * Conductor del vehículo, automático: el elegido (si es conductor de esta solicitud) o,
 * si no se eligió, el primer conductor que aún no maneja otro vehículo (el principal primero).
 */
async function pickDriver(sb: Awaited<ReturnType<typeof createSupabaseServerClient>>, requestId: string, wanted: string | null) {
  const [drivers, vehicles] = await Promise.all([
    sb.from("request_visitors").select("id").eq("request_id", requestId).eq("visitor_type", "driver").order("is_main", { ascending: false }).order("created_at"),
    sb.from("request_vehicles").select("driver_id").eq("request_id", requestId).not("driver_id", "is", null),
  ]);
  const ids = (drivers.data ?? []).map((d: { id: string }) => d.id);
  if (wanted && ids.includes(wanted)) return wanted;
  const busy = new Set((vehicles.data ?? []).map((x: { driver_id: string }) => x.driver_id));
  return ids.find((id) => !busy.has(id)) ?? ids[0] ?? null;
}

export async function addVehicleAction(raw: unknown): Promise<Result> {
  const user = await activeUser();
  if (!user) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const parsed = vehicleSchema.safeParse(raw);
  if (!parsed.success) return fail("Revise los datos del vehículo", fieldErrors(parsed.error.issues));
  const v = parsed.data;
  const sb = await createSupabaseServerClient();
  const driverId = v.vehicleKind === "vehiculo" ? await pickDriver(sb, v.requestId, v.driverId ?? null) : null;
  const { error } = await sb
    .from("request_vehicles")
    .insert({ request_id: v.requestId, plate: v.plate, vehicle_kind: v.vehicleKind, driver_id: driverId });
  if (error) return fail(dbError(error, "No se pudo agregar el vehículo."));
  refresh(v.requestId);
  return ok(undefined);
}

export async function removeVehicleAction(requestId: string, vehicleId: string): Promise<Result> {
  if (!uuid.safeParse(requestId).success || !uuid.safeParse(vehicleId).success) return fail("Datos inválidos");
  const sb = await createSupabaseServerClient();
  const files = await sb.from("request_documents").select("file_path").eq("vehicle_id", vehicleId);
  const { data, error } = await sb.from("request_vehicles").delete().eq("id", vehicleId).eq("request_id", requestId).select("id");
  if (error || !data?.length) return fail(dbError(error, toUserMessage("REQUEST_NOT_EDITABLE")));
  const paths = (files.data ?? []).map((f: { file_path: string }) => f.file_path);
  if (paths.length) await sb.storage.from(REQUEST_BUCKET).remove(paths);
  refresh(requestId);
  return ok(undefined);
}

/* ------------------------------------------------------------------ Documentos */

const MAX_CARGO_DOCS_PER_KIND = 20;

/** Registra un archivo ya subido a Storage (la ruta debe pertenecer a la empresa y a la solicitud). */
export async function registerDocumentAction(raw: unknown): Promise<Result> {
  const user = await activeUser();
  if (!user?.company) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const parsed = documentSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Documento inválido", fieldErrors(parsed.error.issues));
  const d = parsed.data;
  if (!d.filePath.startsWith(`${user.company.id}/${d.requestId}/`)) return fail("Ruta de archivo inválida");
  const sb = await createSupabaseServerClient();
  // Reemplazo en el mismo viaje: se retira el documento anterior (si no está aprobado) antes de registrar el nuevo.
  if (d.replaceDocId) {
    const { data: old, error: delErr } = await sb
      .from("request_documents")
      .delete()
      .eq("id", d.replaceDocId)
      .eq("request_id", d.requestId)
      .select("file_path");
    if (delErr || !old?.length) return fail(dbError(delErr, "No se puede reemplazar este documento."));
    await sb.storage.from(REQUEST_BUCKET).remove([(old[0] as { file_path: string }).file_path]);
  }
  const multi = d.ownerKind === "cargo" && (d.docKind === "factura" || d.docKind === "guia_remision");
  if (multi) {
    const { count } = await sb
      .from("request_documents")
      .select("id", { count: "exact", head: true })
      .eq("request_id", d.requestId)
      .eq("owner_kind", "cargo")
      .eq("doc_kind", d.docKind);
    if ((count ?? 0) >= MAX_CARGO_DOCS_PER_KIND) return fail(`Máximo ${MAX_CARGO_DOCS_PER_KIND} documentos de este tipo por solicitud.`);
  }
  const { error } = await sb.from("request_documents").insert({
    request_id: d.requestId,
    owner_kind: d.ownerKind,
    visitor_id: d.ownerKind === "visitor" ? d.visitorId : null,
    vehicle_id: d.ownerKind === "vehicle" ? d.vehicleId : null,
    doc_kind: d.docKind,
    doc_number: d.docNumber,
    file_path: d.filePath,
    file_name: d.fileName,
    file_size: d.fileSize,
    mime_type: d.mimeType,
    uploaded_by: user.id,
  });
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      const slot = String((error as { message?: string }).message ?? "").includes("uq_request_doc_slot");
      if (multi && !slot) return fail(`El N° ${d.docNumber ?? ""} ya está cargado en esta solicitud.`);
      // Base de datos sin la migración 0010: todavía permite un solo documento por tipo.
      return fail(multi ? "Por ahora solo se admite un documento de este tipo. Contacte al administrador del sistema." : "Este documento ya está cargado. Use reemplazar.");
    }
    return fail(dbError(error, "No se pudo registrar el documento."));
  }
  refresh(d.requestId);
  return ok(undefined);
}

export async function deleteDocumentAction(requestId: string, docId: string): Promise<Result> {
  if (!uuid.safeParse(requestId).success || !uuid.safeParse(docId).success) return fail("Datos inválidos");
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb.from("request_documents").delete().eq("id", docId).eq("request_id", requestId).select("file_path");
  if (error || !data?.length) return fail(dbError(error, "No se puede eliminar este documento."));
  await sb.storage.from(REQUEST_BUCKET).remove([(data[0] as { file_path: string }).file_path]);
  refresh(requestId);
  return ok(undefined);
}

/** URL temporal (2 min) para ver un documento. RLS + políticas de Storage validan el acceso. */
export async function documentUrlAction(docId: string): Promise<Result<{ url: string }>> {
  if (!uuid.safeParse(docId).success) return fail("Documento inválido");
  const sb = await createSupabaseServerClient();
  const { data } = await sb.from("request_documents").select("file_path").eq("id", docId).maybeSingle<{ file_path: string }>();
  if (!data) return fail("Documento no encontrado");
  const signed = await sb.storage.from(REQUEST_BUCKET).createSignedUrl(data.file_path, 120);
  if (signed.error || !signed.data) return fail("No se pudo abrir el documento");
  return ok({ url: signed.data.signedUrl });
}

/* ------------------------------------------------------------------ Flujo de estados */

export async function submitRequestAction(id: string): Promise<Result> {
  const user = await activeUser();
  if (!user || !uuid.safeParse(id).success) return fail("Solicitud inválida");
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("submit_request", { p_id: id });
  if (error) return fail(dbError(error, "No se pudo enviar la solicitud."));
  const { data } = await sb.from("appointment_requests").select("code").eq("id", id).single();
  await notify(
    { role: "staff" },
    {
      title: "Nueva solicitud por revisar",
      body: `${user.company?.businessName ?? "Un proveedor"} envió la solicitud ${data?.code ?? ""} para validación documentaria.`,
      link: `/solicitudes/${id}`,
      kind: "warning",
    },
  );
  refresh(id);
  return ok(undefined);
}

export async function reviewDocumentAction(requestId: string, docId: string, approve: boolean, reason?: string): Promise<Result> {
  const user = await activeUser();
  if (!user || !isStaff(user)) return fail(toUserMessage("FORBIDDEN"));
  if (!uuid.safeParse(docId).success || !uuid.safeParse(requestId).success) return fail("Documento inválido");
  if (!approve) {
    const r = reasonSchema.safeParse(reason ?? "");
    if (!r.success) return fail(r.error.issues[0].message);
  }
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("review_request_document", { p_doc_id: docId, p_approve: approve, p_reason: reason ?? null });
  if (error) return fail(dbError(error, "No se pudo registrar la revisión."));
  refresh(requestId);
  return ok(undefined);
}

/** Aprobar en bloque todos los documentos en revisión (atajo para el administrador). */
/** Alcance de una aprobación en bloque: toda la solicitud, un grupo (visitantes, vehículos, mercadería) o un titular. */
const approveScopeSchema = z
  .object({
    ownerKind: z.enum(["visitor", "vehicle", "cargo"]).optional(),
    visitorId: z.uuid().optional(),
    vehicleId: z.uuid().optional(),
  })
  .optional();

/** Aprueba de una vez los documentos pendientes de revisión del alcance indicado. */
export async function approveAllDocumentsAction(requestId: string, scope?: z.infer<typeof approveScopeSchema>): Promise<Result<{ count: number }>> {
  const user = await activeUser();
  if (!user || !isStaff(user) || !uuid.safeParse(requestId).success) return fail(toUserMessage("FORBIDDEN"));
  const sc = approveScopeSchema.safeParse(scope);
  if (!sc.success) return fail("Datos inválidos");
  const sb = await createSupabaseServerClient();
  let q = sb.from("request_documents").select("id").eq("request_id", requestId).eq("status", "in_review");
  if (sc.data?.ownerKind) q = q.eq("owner_kind", sc.data.ownerKind);
  if (sc.data?.visitorId) q = q.eq("visitor_id", sc.data.visitorId);
  if (sc.data?.vehicleId) q = q.eq("vehicle_id", sc.data.vehicleId);
  const { data } = await q;
  const ids = (data ?? []).map((d) => (d as { id: string }).id);
  // En lotes paralelos: una solicitud con 20 documentos ya no espera 20 viajes seguidos a la base.
  for (let i = 0; i < ids.length; i += 8) {
    const results = await Promise.all(ids.slice(i, i + 8).map((id) => sb.rpc("review_request_document", { p_doc_id: id, p_approve: true, p_reason: null })));
    const failed = results.find((r) => r.error);
    if (failed) {
      refresh(requestId);
      return fail(dbError(failed.error, "No se pudo aprobar todos los documentos."));
    }
  }
  refresh(requestId);
  return ok({ count: data?.length ?? 0 });
}

export async function finalizeReviewAction(id: string, approve: boolean, observation?: string): Promise<Result> {
  const user = await activeUser();
  if (!user || !isStaff(user) || !uuid.safeParse(id).success) return fail(toUserMessage("FORBIDDEN"));
  if (!approve) {
    const r = reasonSchema.safeParse(observation ?? "");
    if (!r.success) return fail(r.error.issues[0].message);
  }
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("finalize_request_review", { p_id: id, p_approve: approve, p_observation: observation ?? null });
  if (error) return fail(dbError(error, "No se pudo finalizar la revisión."));
  const { data } = await sb.from("appointment_requests").select("code, company_id").eq("id", id).single();
  if (data) {
    await notify(
      { companyId: data.company_id as string },
      approve
        ? {
            title: "¡Solicitud aprobada!",
            body: `Su solicitud ${data.code} fue aprobada. Ya puede elegir la fecha y hora de su cita.`,
            link: `/solicitudes/${id}`,
            kind: "success",
          }
        : {
            title: "Solicitud observada",
            body: `Su solicitud ${data.code} tiene observaciones: ${observation}`.slice(0, 400),
            link: `/solicitudes/${id}`,
            kind: "danger",
          },
    );
  }
  refresh(id);
  return ok(undefined);
}

export async function cancelRequestAction(id: string, reason: string): Promise<Result> {
  const user = await activeUser();
  if (!user || !uuid.safeParse(id).success) return fail("Solicitud inválida");
  const r = reasonSchema.safeParse(reason);
  if (!r.success) return fail(r.error.issues[0].message);
  const sb = await createSupabaseServerClient();
  const { error } = await sb.rpc("cancel_request", { p_id: id, p_reason: r.data });
  if (error) return fail(dbError(error, "No se pudo cancelar la solicitud."));
  refresh(id);
  return ok(undefined);
}

const scheduleSchema = z.object({
  requestId: z.uuid(),
  dockId: z.uuid(),
  timeSlotId: z.uuid(),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Paso 3 · Elegir cupo: crea la cita a partir de la solicitud aprobada. */
export async function scheduleRequestAction(raw: unknown): Promise<Result<{ appointmentId: string; code: string }>> {
  const user = await activeUser();
  if (!user) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const parsed = scheduleSchema.safeParse(raw);
  if (!parsed.success) return fail("Cupo inválido");
  const s = parsed.data;
  const sb = await createSupabaseServerClient();
  const { data: apptId, error } = await sb.rpc("schedule_request", {
    p_id: s.requestId,
    p_dock_id: s.dockId,
    p_time_slot_id: s.timeSlotId,
    p_slot_date: s.slotDate,
  });
  if (error || !apptId) return fail(dbError(error, "No se pudo reservar el cupo."));
  const { data: appt } = await sb
    .from("appointments")
    .select("code, slot_date, start_time, company:companies(business_name)")
    .eq("id", apptId as string)
    .single<{ code: string; slot_date: string; start_time: string; company: { business_name: string } | null }>();
  const when = appt ? `${appt.slot_date.split("-").reverse().join("/")} a las ${appt.start_time.slice(0, 5)}` : "";
  await notify(
    { role: "staff" },
    { title: "Nueva cita programada", body: `${appt?.company?.business_name ?? "Un proveedor"} reservó la cita ${appt?.code ?? ""} para el ${when}.`, link: `/citas/${apptId}`, kind: "info" },
  );
  revalidatePath("/agenda");
  revalidatePath("/citas");
  refresh(s.requestId);
  return ok({ appointmentId: apptId as string, code: appt?.code ?? "" });
}

