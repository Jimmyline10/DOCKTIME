import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import type { AccountStatus } from "@/modules/auth/domain/user";
import type { CompanyRepository } from "../application/company.service";
import type { Company } from "../domain/company";

type Row = {
  id: string;
  ruc: string;
  business_name: string;
  trade_name: string | null;
  address: string | null;
  phone: string | null;
  status: AccountStatus;
  created_at: string;
  profiles: { count: number }[];
  appointments: { count: number }[];
};

export class SupabaseCompanyRepository implements CompanyRepository {
  constructor(private readonly sb: SupabaseServerClient) {}

  async list(search?: string): Promise<Company[]> {
    let q = this.sb
      .from("companies")
      .select("id, ruc, business_name, trade_name, address, phone, status, created_at, profiles(count), appointments(count)")
      .order("business_name");
    const s = search?.replace(/[%,()]/g, "").trim();
    if (s) q = q.or(`business_name.ilike.%${s}%,ruc.ilike.%${s}%,trade_name.ilike.%${s}%`);
    const { data, error } = await q.returns<Row[]>();
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id,
      ruc: r.ruc,
      businessName: r.business_name,
      tradeName: r.trade_name,
      address: r.address,
      phone: r.phone,
      status: r.status,
      createdAt: r.created_at,
      usersCount: r.profiles?.[0]?.count ?? 0,
      appointmentsCount: r.appointments?.[0]?.count ?? 0,
    }));
  }

  async listActiveOptions() {
    const { data, error } = await this.sb
      .from("companies")
      .select("id, ruc, business_name")
      .eq("status", "active")
      .order("business_name");
    if (error) throw error;
    return (data ?? []).map((c) => ({ id: c.id, label: `${c.business_name} · RUC ${c.ruc}` }));
  }

  async setStatus(id: string, status: AccountStatus) {
    const { error } = await this.sb.from("companies").update({ status }).eq("id", id);
    if (error) throw error;
  }
}
