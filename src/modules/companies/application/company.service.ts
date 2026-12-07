import { isAdmin, type AccountStatus, type SessionUser } from "@/modules/auth/domain/user";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, type Result } from "@/shared/lib/result";
import type { Company } from "../domain/company";

export interface CompanyRepository {
  list(search?: string): Promise<Company[]>;
  listActiveOptions(): Promise<{ id: string; label: string }[]>;
  setStatus(id: string, status: AccountStatus): Promise<void>;
}

export class CompanyService {
  constructor(private readonly repo: CompanyRepository) {}

  list(search?: string) {
    return this.repo.list(search);
  }

  activeOptions() {
    return this.repo.listActiveOptions();
  }

  async setStatus(actor: SessionUser, id: string, status: AccountStatus): Promise<Result> {
    if (!isAdmin(actor)) return fail(toUserMessage("FORBIDDEN"));
    if (status === "pending") return fail("Estado no permitido");
    try {
      await this.repo.setStatus(id, status);
      return ok(undefined);
    } catch (e) {
      return fail(toUserMessage(e));
    }
  }
}
