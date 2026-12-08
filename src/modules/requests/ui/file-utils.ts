"use client";

import { MAX_DOC_MB } from "../domain/catalog";

export type AllowedMime = "application/pdf" | "image/jpeg" | "image/png";

/** Detecta el tipo REAL por la firma del archivo (no confía en la extensión). */
async function sniff(file: File): Promise<AllowedMime | null> {
  const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  return null;
}

export async function validateDocFile(file: File): Promise<{ ok: true; mime: AllowedMime } | { ok: false; error: string }> {
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  if (file.size > MAX_DOC_MB * 1024 * 1024) return { ok: false, error: `El archivo supera ${MAX_DOC_MB} MB.` };
  if (file.name.length > 150) return { ok: false, error: "El nombre del archivo es demasiado largo." };
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return { ok: false, error: "Solo se permiten archivos PDF, JPG o PNG." };
  const mime = await sniff(file);
  if (!mime) return { ok: false, error: "El archivo no es un PDF o imagen válido (puede estar dañado o renombrado)." };
  return { ok: true, mime };
}

export const extFor = (mime: AllowedMime) => (mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg");
