"use server";

import { z } from "zod";
import { createSupabaseAdminClient } from "@/shared/lib/supabase/admin";
import { getSessionUser } from "@/shared/server/session";

const subSchema = z.object({
  endpoint: z.url().max(1000).refine((u) => u.startsWith("https://"), "Endpoint inválido"),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(10).max(100) }),
  userAgent: z.string().max(300).optional(),
});

/** Guarda la suscripción push de este dispositivo para el usuario actual. */
export async function savePushSubscriptionAction(raw: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sesión expirada" };
  const parsed = subSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Suscripción inválida" };
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: "Notificaciones no configuradas en el servidor" };
  const s = parsed.data;
  // Un mismo navegador puede haber pertenecido a otro usuario: el endpoint se reasigna al actual.
  await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
  const { error } = await admin
    .from("push_subscriptions")
    .insert({ user_id: user.id, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, user_agent: s.userAgent ?? null });
  return error ? { ok: false, error: "No se pudo activar en este dispositivo" } : { ok: true };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<void> {
  const user = await getSessionUser();
  const admin = createSupabaseAdminClient();
  if (!user || !admin || typeof endpoint !== "string") return;
  await admin.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", user.id);
}
