/**
 * Resultado uniforme para casos de uso y server actions.
 * Evita lanzar excepciones a través de la frontera cliente/servidor.
 */
export type Result<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (error: string, fieldErrors?: Record<string, string>): Result<never> => ({
  ok: false,
  error,
  fieldErrors,
});

/** Convierte issues de zod en un mapa campo → mensaje (primer error por campo). */
export function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
