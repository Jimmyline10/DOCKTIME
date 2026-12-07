/** Placas peruanas: ABC-123, A1B-234, AB-1234 (con o sin guion). */
const PLATE_RE = /^[A-Z0-9]{2,3}-?[A-Z0-9]{3,4}$/;

export function normalizePlate(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!clean.includes("-") && clean.length === 6) return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  return clean;
}

export function isValidPlate(plate: string): boolean {
  return PLATE_RE.test(plate);
}
