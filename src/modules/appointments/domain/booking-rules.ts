/**
 * Reglas estrictas del formulario de cita. Se usan en el navegador (validación en vivo)
 * y en el servidor (zod), para que ambos digan exactamente lo mismo.
 */

/** DNI peruano: exactamente 8 dígitos y no una secuencia trivial (00000000, 11111111, 12345678…). */
export function dniError(raw: string, required: boolean): string | null {
  const v = raw.trim();
  if (!v) return required ? "Ingrese el DNI" : null;
  if (!/^\d+$/.test(v)) return "El DNI solo contiene números";
  if (v.length !== 8) return "El DNI tiene 8 dígitos";
  if (/^(\d)\1{7}$/.test(v) || v === "12345678" || v === "87654321") return "DNI inválido";
  return null;
}

/** Licencia de conducir (MTC): una letra seguida de 8 dígitos, p. ej. Q45678912. Opcional. */
export function licenseError(raw: string): string | null {
  const v = raw.trim().toUpperCase();
  if (!v) return null;
  if (!/^[A-Z]\d{8}$/.test(v)) return "Formato: 1 letra + 8 dígitos (ej. Q45678912)";
  return null;
}

/** Nombre de persona: al menos nombre y apellido, solo letras. */
const LETTERS = "A-Za-zÁÉÍÓÚÜÑáéíóúüñ";
const PERSON_RE = new RegExp(`^[${LETTERS}]+(?:[ '-][${LETTERS}]+)+$`);
export const collapse = (s: string) => s.trim().replace(/\s+/g, " ");
export function personError(raw: string, label = "el nombre"): string | null {
  const v = collapse(raw);
  if (!v) return `Ingrese ${label}`;
  if (/\d/.test(v)) return "El nombre no debe contener números";
  if (!PERSON_RE.test(v)) return v.includes(" ") ? "Use solo letras" : "Ingrese nombre y apellido";
  if (v.length > 80) return "Máximo 80 caracteres";
  if (v.split(" ").some((w) => w.length < 2)) return "Escriba nombres completos, sin iniciales";
  return null;
}

/** Placa peruana: ABC-123 / A1B-234 (3 + 3) o AB-1234 (formato anterior). */
export function plateError(normalized: string): string | null {
  if (!normalized) return "Ingrese la placa";
  if (/^(?=[A-Z0-9]{3}-)(?=.*[A-Z])[A-Z0-9]{3}-\d{3}$/.test(normalized) || /^[A-Z]{2}-\d{4}$/.test(normalized)) return null;
  return "Placa inválida (ej. ABC-123)";
}

/** Pallets: entero de 1 a 999. */
export function palletsError(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "Ingrese la cantidad";
  if (!/^\d+$/.test(v)) return "Solo números enteros";
  const n = Number(v);
  if (n < 1) return "Mínimo 1 pallet";
  if (n > 999) return "Máximo 999 pallets";
  return null;
}

/** Observación: texto libre sin caracteres de código (< > { } etc.). */
const NOTES_RE = new RegExp(`^[${LETTERS}0-9#°º&.,;:'"()/%+\\s-]*$`);
export function notesError(raw: string): string | null {
  if (raw.length > 500) return "Máximo 500 caracteres";
  if (!NOTES_RE.test(raw)) return "Contiene caracteres no permitidos";
  return null;
}

/**
 * Comprobantes SUNAT: SERIE-CORRELATIVO.
 * - Factura: serie F### o E001 (electrónica) o 4 dígitos (física) · correlativo de 1 a 8 dígitos.
 * - Guía de remisión: serie T### / EG## / V### o 4 dígitos (física).
 */
const INVOICE_RE = /^(F[A-Z0-9]{3}|E001|\d{4})-\d{1,8}$/;
const GUIDE_RE = /^(T[A-Z0-9]{3}|EG\d{2}|V[A-Z0-9]{3}|\d{4})-\d{1,8}$/;
export function docNumberError(type: "invoice" | "guide", raw: string): string | null {
  const v = raw.trim().toUpperCase();
  if (!v) return "Ingrese el número";
  const ok = type === "invoice" ? INVOICE_RE.test(v) : GUIDE_RE.test(v);
  if (!ok) return type === "invoice" ? "Formato: F001-00012345" : "Formato: T001-00004567";
  if (/-0+$/.test(v)) return "El correlativo no puede ser 0";
  return null;
}

export const PDF_MAX_NAME = 120;

/** Comprueba la firma real del archivo (%PDF-) para no aceptar archivos renombrados. */
export async function isRealPdf(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}
