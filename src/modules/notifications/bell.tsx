"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, BellRing, CheckCheck, Smartphone } from "lucide-react";
import { getSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import { cn } from "@/shared/lib/utils";
import { savePushSubscriptionAction } from "./actions";
import { playNotificationSound, unlockAudio } from "./sound";

interface Notification {
  id: string;
  title: string;
  body: string;
  link: string | null;
  kind: string;
  read_at: string | null;
  created_at: string;
}

const KIND_DOT: Record<string, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  info: "bg-blue-500",
};

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return new Date(iso).toLocaleDateString("es-PE", { day: "2-digit", month: "short" });
}

function urlBase64ToUint8Array(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Campana de notificaciones: bandeja en tiempo real + sonido + notificaciones del sistema (push). */
export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [pushState, setPushState] = useState<"unsupported" | "default" | "granted" | "denied" | "subscribed">("default");
  const [ringing, setRinging] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = items.filter((n) => !n.read_at).length;

  const load = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    const { data } = await sb
      .from("notifications")
      .select("id, title, body, link, kind, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(25);
    setItems((data as Notification[]) ?? []);
  }, []);

  // Carga inicial + suscripción en tiempo real.
  useEffect(() => {
    void load();
    const sb = getSupabaseBrowserClient();
    const channel = sb
      .channel(`notif-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, (payload: { new: unknown }) => {
        const n = payload.new as Notification;
        setItems((prev) => [n, ...prev.filter((x) => x.id !== n.id)].slice(0, 25));
        playNotificationSound();
        setRinging(true);
        setTimeout(() => setRinging(false), 1200);
        toast(n.title, { description: n.body, action: n.link ? { label: "Ver", onClick: () => router.push(n.link!) } : undefined });
        router.refresh();
      })
      .subscribe();
    // Si la pestaña estuvo en segundo plano, se sincroniza al volver.
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void sb.removeChannel(channel);
    };
  }, [userId, load, router]);

  // Desbloquea el audio con la primera interacción (requisito de los navegadores).
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Estado de las notificaciones del sistema en este dispositivo.
  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("unsupported");
      return;
    }
    if (Notification.permission === "denied") return setPushState("denied");
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setPushState(sub ? "subscribed" : (Notification.permission as "default" | "granted"));
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function enablePush() {
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) return toast.error("Las notificaciones del sistema aún no están configuradas en el servidor.");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "default");
        return toast.error("Permiso denegado. Puede habilitarlo desde el candado de la barra de direcciones.");
      }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
      const json = sub.toJSON();
      const res = await savePushSubscriptionAction({ endpoint: json.endpoint, keys: json.keys, userAgent: navigator.userAgent.slice(0, 300) });
      if (!res.ok) return toast.error(res.error ?? "No se pudo activar");
      setPushState("subscribed");
      playNotificationSound();
      toast.success("Notificaciones activadas en este dispositivo", { description: "Le avisaremos aunque la aplicación esté cerrada." });
    } catch {
      toast.error("No se pudieron activar las notificaciones en este navegador.");
    }
  }

  async function markAllRead() {
    const ids = items.filter((n) => !n.read_at).map((n) => n.id);
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await getSupabaseBrowserClient().from("notifications").update({ read_at: now }).in("id", ids);
  }

  async function openItem(n: Notification) {
    setOpen(false);
    if (!n.read_at) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: now } : x)));
      await getSupabaseBrowserClient().from("notifications").update({ read_at: now }).eq("id", n.id);
    }
    if (n.link) router.push(n.link);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn("relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100", open && "bg-slate-100")}
        aria-label={unread ? `Notificaciones: ${unread} sin leer` : "Notificaciones"}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {ringing ? <BellRing className="h-5 w-5 animate-[wiggle_0.4s_ease-in-out_3] text-brand-600" /> : <Bell className="h-5 w-5" />}
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-[360px] max-w-[calc(100vw-2rem)] animate-scale-in overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[var(--shadow-pop)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Notificaciones</p>
            <button type="button" onClick={markAllRead} disabled={!unread} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline disabled:text-slate-300 disabled:no-underline">
              <CheckCheck className="h-3.5 w-3.5" /> Marcar todas como leídas
            </button>
          </div>

          {pushState !== "subscribed" && pushState !== "unsupported" && (
            <div className="flex items-start gap-3 border-b border-slate-100 bg-brand-50 px-4 py-3">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-slate-900">Reciba avisos aunque la app esté cerrada</p>
                {pushState === "denied" ? (
                  <p className="mt-0.5 text-xs text-slate-600">Están bloqueadas en este navegador. Habilítelas desde el candado junto a la dirección.</p>
                ) : (
                  <button type="button" onClick={enablePush} className="mt-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">
                    Activar notificaciones
                  </button>
                )}
              </div>
            </div>
          )}

          <ul className="max-h-[420px] overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-4 py-10 text-center text-[13px] text-slate-500">No tiene notificaciones.</li>
            ) : (
              items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={cn("flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50", !n.read_at && "bg-brand-50/40")}
                  >
                    <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-slate-200" : (KIND_DOT[n.kind] ?? KIND_DOT.info))} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[13px] text-slate-900", !n.read_at && "font-semibold")}>{n.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-slate-600">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-slate-400">{ago(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
