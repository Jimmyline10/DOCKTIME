import "server-only";
import webpush from "web-push";
import { createSupabaseAdminClient } from "@/shared/lib/supabase/admin";

/**
 * Notificaciones del sistema.
 * - Se guardan en la bandeja (tabla notifications) → la campana las recibe en tiempo real con sonido.
 * - Se envían por Web Push → llegan aunque la app esté cerrada (celular o PC).
 * Usa el rol de servidor; nunca se expone al navegador.
 */
export type Audience = { userIds: string[] } | { role: "staff" } | { companyId: string };

export interface NotificationPayload {
  title: string;
  body: string;
  link?: string;
  kind?: "info" | "success" | "warning" | "danger";
}

let vapidReady: boolean | null = null;
function pushEnabled(): boolean {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (vapidReady = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:soporte@vegaconnect.pe", pub, priv);
  return (vapidReady = true);
}

async function resolveUsers(admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>, to: Audience): Promise<string[]> {
  if ("userIds" in to) return [...new Set(to.userIds)];
  const q = admin.from("profiles").select("id").eq("status", "active");
  const { data } = "role" in to ? await q.in("role", ["admin", "operator"]) : await q.eq("company_id", to.companyId);
  return (data ?? []).map((r: { id: string }) => r.id);
}

/** Nunca lanza: una falla de notificación no debe romper la operación principal. */
export async function notify(to: Audience, payload: NotificationPayload): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    const users = await resolveUsers(admin, to);
    if (users.length === 0) return;

    const title = payload.title.slice(0, 120);
    const body = payload.body.slice(0, 400);
    const link = payload.link && /^\/[A-Za-z0-9/_?=&.-]*$/.test(payload.link) ? payload.link : null;

    await admin.from("notifications").insert(users.map((user_id) => ({ user_id, title, body, link, kind: payload.kind ?? "info" })));

    if (!pushEnabled()) return;
    const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", users);
    const message = JSON.stringify({ title, body, link: link ?? "/panel", tag: `vc-${Date.now()}` });
    await Promise.all(
      (subs ?? []).map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, {
            TTL: 60 * 60 * 24,
            urgency: "high",
            timeout: 8000,
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // Suscripción vencida o revocada por el usuario: se elimina.
          if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
        }
      }),
    );
  } catch (e) {
    console.error("[notify]", e);
  }
}
