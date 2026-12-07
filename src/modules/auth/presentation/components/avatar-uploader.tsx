"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Trash2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import { Avatar } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { setAvatarAction } from "../actions";

const BUCKET = "avatars";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Redimensiona a máx. 512 px para que la foto cargue rápido en toda la app. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/webp", 0.88));
}

export function AvatarUploader({ userId, name, url }: { userId: string; name: string; url: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(url);

  async function clearFolder() {
    const sb = getSupabaseBrowserClient();
    const { data } = await sb.storage.from(BUCKET).list(userId);
    if (data?.length) await sb.storage.from(BUCKET).remove(data.map((f: { name: string }) =>`${userId}/${f.name}`));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!TYPES[file.type]) return toast.error("Formato no permitido. Use JPG, PNG o WEBP.");
    if (file.size > 10 * 1024 * 1024) return toast.error("La imagen supera los 10 MB.");
    setBusy(true);
    try {
      const blob = await shrink(file).catch(() => file);
      if (blob.size > MAX_BYTES) throw new Error("La imagen optimizada supera los 2 MB.");
      const sb = getSupabaseBrowserClient();
      await clearFolder();
      const path = `${userId}/avatar-${Date.now()}.${blob.type === "image/webp" ? "webp" : TYPES[file.type]}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || file.type, cacheControl: "31536000", upsert: false });
      if (error) throw error;
      const publicUrl = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      const res = await setAvatarAction(publicUrl);
      if (!res.ok) throw new Error(res.error);
      setPreview(publicUrl);
      toast.success("Foto de perfil actualizada");
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(/bucket not found/i.test(msg) ? "La foto de perfil aún no está habilitada en la base de datos." : msg || "No se pudo subir la imagen.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    setBusy(true);
    const res = await setAvatarAction(null);
    if (res.ok) {
      await clearFolder().catch(() => undefined);
      setPreview(null);
      toast.success("Foto de perfil eliminada");
      router.refresh();
    } else toast.error(res.error);
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="group relative rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-500/40"
        aria-label="Cambiar foto de perfil"
      >
        <Avatar name={name} url={preview} className="h-24 w-24 text-2xl ring-4 ring-white shadow-md" />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-navy-950/55 text-white opacity-0 transition group-hover:opacity-100">
          <Camera className="h-6 w-6" />
        </span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" loading={busy} onClick={() => input.current?.click()}>
          <Camera className="h-3.5 w-3.5" /> {preview ? "Cambiar foto" : "Subir foto"}
        </Button>
        {preview && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onRemove} className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label="Quitar foto">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-[11px] text-slate-400">JPG, PNG o WEBP · se optimiza automáticamente</p>
    </div>
  );
}
