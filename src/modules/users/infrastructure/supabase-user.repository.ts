import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import type { AccountStatus, Role } from "@/modules/auth/domain/user";
import type { UserProvisioner, UserRecord, UserRepository } from "../application/user.service";

type Row = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  position: string | null;
  role: Role;
  status: AccountStatus;
  created_at: string;
  company: { business_name: string; ruc: string } | null;
};

export class SupabaseUserRepository implements UserRepository {
  constructor(private readonly sb: SupabaseServerClient) {}

  async list(filter: { role?: "staff" | "supplier"; status?: AccountStatus; search?: string }): Promise<UserRecord[]> {
    let q = this.sb
      .from("profiles")
      .select("id, full_name, email, phone, position, role, status, created_at, company:companies(business_name, ruc)")
      .order("created_at", { ascending: false })
      .limit(500);
    if (filter.role === "staff") q = q.in("role", ["admin", "operator", "security"]);
    if (filter.role === "supplier") q = q.eq("role", "supplier");
    if (filter.status) q = q.eq("status", filter.status);
    const s = filter.search?.replace(/[%,()]/g, "").trim();
    if (s) q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%`);
    const { data, error } = await q.returns<Row[]>();
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      position: r.position,
      role: r.role,
      status: r.status,
      companyName: r.company?.business_name ?? null,
      companyRuc: r.company?.ruc ?? null,
      createdAt: r.created_at,
    }));
  }

  async update(id: string, patch: { role?: Role; status?: AccountStatus }) {
    const { error } = await this.sb.from("profiles").update(patch).eq("id", id);
    if (error) throw error;
  }
}

/** Crea usuarios internos con la API de administración de Supabase. */
export class SupabaseUserProvisioner implements UserProvisioner {
  constructor(private readonly admin: SupabaseClient | null) {}

  get available() {
    return this.admin !== null;
  }

  async createStaff(input: { email: string; password: string; fullName: string; role: "admin" | "operator" | "security" }) {
    if (!this.admin) throw new Error("SERVICE_ROLE_NOT_CONFIGURED");
    const { data, error } = await this.admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
    if (error) throw error;
    const { error: upd } = await this.admin
      .from("profiles")
      .update({ role: input.role, status: "active" })
      .eq("id", data.user.id);
    if (upd) throw upd;
  }
}
