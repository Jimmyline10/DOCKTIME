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
  company: { id: string; ruc: string; business_name: string; status: SessionUser["status"] } | null;
};

export class SupabaseSessionReader implements SessionReader {
  constructor(private readonly sb: SupabaseServerClient) {}

  async currentUser(): Promise<SessionUser | null> {
    // JWT verificado (localmente con llaves asimétricas; si no, contra Auth).
    const { data: auth } = await this.sb.auth.getClaims();
    const userId = auth?.claims?.sub;
    if (!userId) return null;

    const { data } = await this.sb
      .from("profiles")
      .select("id, email, full_name, phone, position, role, status, company:companies(id, ruc, business_name, status)")
      .eq("id", userId)
      .maybeSingle<ProfileRow>();

    if (!data) return null;
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name,
      phone: data.phone,
      position: data.position,
      role: data.role,
      status: data.status,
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
