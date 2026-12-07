import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import type { SessionReader } from "../application/ports";
import type { SessionUser } from "../domain/user";

type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  position: string | null;
  role: SessionUser["role"];
  status: SessionUser["status"];
  avatar_url?: string | null;
  company: { id: string; ruc: string; business_name: string; status: SessionUser["status"] } | null;
};

const BASE_COLUMNS = "id, email, full_name, phone, position, role, status, company:companies(id, ruc, business_name, status)";
/** Código de Postgres para "columna inexistente" (migración 0003 aún no aplicada). */
const UNDEFINED_COLUMN = "42703";

/** Sesión autenticada cuyo perfil no está disponible (permisos o datos faltantes). */
export class ProfileUnavailableError extends Error {
  readonly name = "ProfileUnavailableError";
}

export class SupabaseSessionReader implements SessionReader {
  constructor(private readonly sb: SupabaseServerClient) {}

  private fetchProfile(userId: string, withAvatar: boolean) {
    return this.sb
      .from("profiles")
      .select(withAvatar ? `${BASE_COLUMNS}, avatar_url` : BASE_COLUMNS)
      .eq("id", userId)
      .maybeSingle<ProfileRow>();
  }

  async currentUser(): Promise<SessionUser | null> {
    // JWT verificado (localmente con llaves asimétricas; si no, contra Auth).
    const { data: auth } = await this.sb.auth.getClaims();
    const userId = auth?.claims?.sub;
    if (!userId) return null;

    let { data, error } = await this.fetchProfile(userId, true);
    if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await this.fetchProfile(userId, false));

    // Hay sesión válida pero el perfil no se puede leer: NO devolver null, porque la app
    // redirigiría a /login y el middleware (que sí ve la sesión) de vuelta a /panel → bucle infinito.
    if (error) throw new ProfileUnavailableError(`No se pudo leer el perfil: ${error.message}`);
    if (!data) throw new ProfileUnavailableError("La cuenta no tiene un perfil asociado.");
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name,
      phone: data.phone,
      position: data.position,
      role: data.role,
      status: data.status,
      avatarUrl: data.avatar_url ?? null,
      company: data.company
        ? {
            id: data.company.id,
            ruc: data.company.ruc,
            businessName: data.company.business_name,
            status: data.company.status,
          }
        : null,
    };
  }
}
