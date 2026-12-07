"use client";
import { getSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import { STORAGE_BUCKET } from "@/shared/lib/env";

/**
 * Sube los PDF directamente desde el navegador a Supabase Storage
 * (evita el límite de tamaño de las funciones serverless). Las políticas de
 * Storage restringen la escritura a la carpeta de la empresa del usuario.
 */
export interface DocumentUploader {
  upload(companyId: string, file: File): Promise<{ path: string }>;
  remove(paths: string[]): Promise<void>;
}

export const supabaseDocumentUploader: DocumentUploader = {
  async upload(companyId, file) {
    const month = new Date().toISOString().slice(0, 7);
    const path = `${companyId}/${month}/${crypto.randomUUID()}.pdf`;
    const { error } = await getSupabaseBrowserClient()
      .storage.from(STORAGE_BUCKET)
      .upload(path, file, { contentType: "application/pdf", upsert: false });
    if (error) throw error;
    return { path };
  },
  async remove(paths) {
    if (paths.length === 0) return;
    await getSupabaseBrowserClient().storage.from(STORAGE_BUCKET).remove(paths);
  },
};
