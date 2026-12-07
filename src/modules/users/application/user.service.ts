import { z } from "zod";
import { isAdmin, isStaff, type AccountStatus, type Role, type SessionUser } from "@/modules/auth/domain/user";
import { passwordPolicy } from "@/modules/auth/domain/schemas";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, zodFieldErrors, type Result } from "@/shared/lib/result";

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  position: string | null;
  role: Role;
  status: AccountStatus;
  companyName: string | null;
  companyRuc: string | null;
  createdAt: string;
}

export interface UserRepository {
  list(filter: { role?: "staff" | "supplier"; status?: AccountStatus; search?: string }): Promise<UserRecord[]>;
  update(id: string, patch: { role?: Role; status?: AccountStatus }): Promise<void>;
}

/** Puerto para la creación de cuentas internas (requiere privilegios de servicio). */
export interface UserProvisioner {
  readonly available: boolean;
  createStaff(input: { email: string; password: string; fullName: string; role: "admin" | "operator" }): Promise<void>;
}

export const staffUserSchema = z.object({
  fullName: z.string().trim().min(3, "Requerido").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido")),
  role: z.enum(["admin", "operator"]),
  password: passwordPolicy,
});

export class UserService {
  constructor(
    private readonly repo: UserRepository,
    private readonly provisioner: UserProvisioner,
  ) {}

  get canProvision() {
    return this.provisioner.available;
  }

  list(actor: SessionUser, filter: Parameters<UserRepository["list"]>[0]) {
    if (!isStaff(actor)) return Promise.resolve([]);
    return this.repo.list(filter);
  }

  async setStatus(actor: SessionUser, id: string, status: AccountStatus): Promise<Result> {
    if (!isAdmin(actor)) return fail(toUserMessage("FORBIDDEN"));
    if (id === actor.id) return fail("No puede cambiar el estado de su propio usuario.");
    return this.exec(() => this.repo.update(id, { status }));
  }

  async setRole(actor: SessionUser, id: string, role: Role): Promise<Result> {
    if (!isAdmin(actor)) return fail(toUserMessage("FORBIDDEN"));
    if (id === actor.id) return fail("No puede cambiar su propio rol.");
    return this.exec(() => this.repo.update(id, { role }));
  }

  async createStaff(actor: SessionUser, raw: unknown): Promise<Result> {
    if (!isAdmin(actor)) return fail(toUserMessage("FORBIDDEN"));
    if (!this.provisioner.available) {
      return fail("Configure SUPABASE_SERVICE_ROLE_KEY en el servidor para crear usuarios internos.");
    }
    const p = staffUserSchema.safeParse(raw);
    if (!p.success) return fail("Revise los datos", zodFieldErrors(p.error.issues));
    return this.exec(() => this.provisioner.createStaff(p.data));
  }

  private async exec(run: () => Promise<void>): Promise<Result> {
    try {
      await run();
      return ok(undefined);
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? "");
      if (/already|registered|exists/i.test(msg)) return fail("Ya existe un usuario con ese correo.");
      return fail(toUserMessage(e));
    }
  }
}
