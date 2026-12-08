"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AppointmentStatus } from "@/modules/appointments/domain/appointment";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, type Result } from "@/shared/lib/result";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";
import { gateUser } from "./queries";

/** Registra el ingreso (arrive) o la salida (exit) del vehículo en portería. */
export async function gateRegisterAction(id: string, action: "arrive" | "exit"): Promise<Result<{ status: AppointmentStatus }>> {
  if (!(await gateUser())) return fail(toUserMessage("FORBIDDEN"));
  if (!z.uuid().safeParse(id).success || (action !== "arrive" && action !== "exit")) return fail("Datos inválidos");
  const sb = await createSupabaseServerClient();
  const { data, error } = await sb.rpc("gate_register", { p_id: id, p_action: action });
  if (error) {
    if (String(error.message).includes("INVALID_TRANSITION")) return fail("La cita ya cambió de estado. Vuelva a escanear el código.");
    return fail(toUserMessage(error, "No se pudo registrar. Intente nuevamente."));
  }
  revalidatePath("/porteria", "layout");
  revalidatePath("/citas");
  revalidatePath("/panel");
  return ok({ status: data as AppointmentStatus });
}
