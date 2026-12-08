import "server-only";
import { z } from "zod";
import { isSecurity, isStaff } from "@/modules/auth/domain/user";
import type { AppointmentStatus } from "@/modules/appointments/domain/appointment";
import type { DocKind, DocStatus } from "@/modules/requests/domain/catalog";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { getSessionUser } from "@/shared/server/session";

/** Ficha de la cita que ve el vigilante (función gate_lookup, migración 0012). */
export interface GateCard {
  id: string;
  code: string;
  status: AppointmentStatus;
  slot_date: string;
  start_time: string;
  end_time: string;
  dock: string;
  plate: string;
  driver_name: string;
  driver_document: string | null;
  pallets: number | null;
  category: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  company: { name: string; ruc: string; phone: string | null };
  notes?: string | null;
  request: {
    code: string;
    motive?: string;
    cargo_type: "normal" | "peligrosa";
    unit_type?: string;
    packages: number;
    weight: number;
    description?: string | null;
    docs_total: number;
    docs_ok: number;
  } | null;
  people: { id?: string; name: string; dni: string | null; phone?: string | null; type: "driver" | "helper" }[];
  /** Desde la migración 0013. */
  vehicles?: { id: string; plate: string; kind: "vehiculo" | "acoplado"; driver: string | null }[];
  documents?: GateDoc[];
}

export interface GateDoc {
  id: string;
  source: "request" | "appointment";
  owner: "visitor" | "vehicle" | "cargo";
  visitor_id: string | null;
  vehicle_id: string | null;
  kind: DocKind;
  number: string | null;
  status: DocStatus;
  file_name: string;
  mime: string;
}

export interface GateTodayRow {
  code: string;
  status: AppointmentStatus;
  start_time: string;
  end_time: string;
  plate: string;
  company: string;
  dock: string;
}

export async function gateUser() {
  const u = await getSessionUser();
  return u && u.status === "active" && (isSecurity(u) || isStaff(u)) ? u : null;
}

const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,40}$/);

/** Busca la cita por código. `null` = no existe. Lanza si falta la migración o no hay permiso. */
export async function gateLookup(code: string): Promise<GateCard | null> {
  if (!(await gateUser())) throw new Error("FORBIDDEN");
  const parsed = codeSchema.safeParse(code);
  if (!parsed.success) return null;
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb.rpc("gate_lookup", { p_code: parsed.data });
  if (error) throw error;
  return (data as GateCard | null) ?? null;
}

export async function gateToday(): Promise<GateTodayRow[]> {
  if (!(await gateUser())) throw new Error("FORBIDDEN");
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb.rpc("gate_today");
  if (error) throw error;
  return (data ?? []) as GateTodayRow[];
}

