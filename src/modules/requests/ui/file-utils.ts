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

/** Fotos más grandes que esto se reducen antes de subir (las del celular pesan 3–8 MB). */
const COMPRESS_FROM_BYTES = 700 * 1024;
const MAX_SIDE = 2200;
/** Se acepta una foto original más pesada porque se comprime antes de subir. */
const MAX_RAW_IMAGE_MB = 40;

/**
 * Reduce una foto a máx. 2200 px y la guarda como JPG de buena calidad (legible para DNI, licencias, etc.).
 * Si no se puede o no conviene, devuelve el archivo original.
 */
async function compressImage(file: File, mime: AllowedMime): Promise<{ file: File; mime: AllowedMime }> {
  if (mime === "application/pdf" || file.size < COMPRESS_FROM_BYTES || typeof createImageBitmap !== "function") return { file, mime };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, mime };
    ctx.fillStyle = "#ffffff"; // PNG con transparencia -> fondo blanco
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return { file, mime };
    const name = file.name.replace(/\.(jpe?g|png)$/i, "") + ".jpg";
    return { file: new File([blob], name, { type: "image/jpeg" }), mime: "image/jpeg" };
  } catch {
    return { file, mime };
  }
}

export async function validateDocFile(file: File): Promise<{ ok: true; mime: AllowedMime; file: File } | { ok: false; error: string }> {
  if (file.size === 0) return { ok: false, error: "El archivo está vacío." };
  if (file.name.length > 150) return { ok: false, error: "El nombre del archivo es demasiado largo." };
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return { ok: false, error: "Solo se permiten archivos PDF, JPG o PNG." };
  const isImage = /\.(jpe?g|png)$/i.test(file.name);
  if (file.size > (isImage ? MAX_RAW_IMAGE_MB : MAX_DOC_MB) * 1024 * 1024) return { ok: false, error: `El archivo supera ${isImage ? MAX_RAW_IMAGE_MB : MAX_DOC_MB} MB.` };
  const mime = await sniff(file);
  if (!mime) return { ok: false, error: "El archivo no es un PDF o imagen válido (puede estar dañado o renombrado)." };
  const out = await compressImage(file, mime);
  if (out.file.size > MAX_DOC_MB * 1024 * 1024) return { ok: false, error: `El archivo supera ${MAX_DOC_MB} MB.` };
  return { ok: true, mime: out.mime, file: out.file };
}

export const extFor = (mime: AllowedMime) => (mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg");
