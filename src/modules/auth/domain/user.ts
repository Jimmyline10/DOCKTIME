export const ROLES = ["admin", "operator", "supplier"] as const;
export type Role = (typeof ROLES)[number];

export const ACCOUNT_STATUSES = ["pending", "active", "suspended"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  operator: "Operador de almacén",
  supplier: "Proveedor",
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  pending: "Pendiente",
  active: "Activo",
  suspended: "Suspendido",
};

export interface CompanySummary {
  id: string;
  ruc: string;
  businessName: string;
  status: AccountStatus;
}

/** Usuario autenticado con su perfil de negocio. */
export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  position: string | null;
  role: Role;
  status: AccountStatus;
  company: CompanySummary | null;
  /** URL pública de la foto de perfil (null si no tiene). */
  avatarUrl?: string | null;
}

export const isStaff = (u: Pick<SessionUser, "role">) => u.role === "admin" || u.role === "operator";
export const isAdmin = (u: Pick<SessionUser, "role">) => u.role === "admin";

/** Puede operar en el sistema (usuario y, si aplica, empresa activos). */
export function canOperate(u: SessionUser): boolean {
  if (u.status !== "active") return false;
  if (isStaff(u)) return true;
  return !!u.company && u.company.status === "active";
}
