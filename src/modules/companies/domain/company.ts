import type { AccountStatus } from "@/modules/auth/domain/user";

export interface Company {
  id: string;
  ruc: string;
  businessName: string;
  tradeName: string | null;
  address: string | null;
  phone: string | null;
  status: AccountStatus;
  createdAt: string;
  usersCount: number;
  appointmentsCount: number;
}
