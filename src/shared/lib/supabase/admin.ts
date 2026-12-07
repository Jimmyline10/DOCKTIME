import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/shared/lib/env";

/**
 * Cliente con service role. SOLO para operaciones administrativas del lado
 * servidor (p. ej. crear usuarios internos). Nunca exponer al navegador.
 */
export function createSupabaseAdminClient() {
  const key = env.serviceRoleKey;
  if (!key) return null;
  return createClient(env.supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
