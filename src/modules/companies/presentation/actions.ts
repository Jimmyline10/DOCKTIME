"use server";
import { revalidatePath } from "next/cache";
import type { AccountStatus } from "@/modules/auth/domain/user";
import { fail, type Result } from "@/shared/lib/result";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";

export async function setCompanyStatusAction(id: string, status: AccountStatus): Promise<Result> {
  const actor = await getSessionUser();
  if (!actor) return fail("Sesión expirada");
  const { companies } = await getContainer();
  const res = await companies.setStatus(actor, id, status);
  if (res.ok) revalidatePath("/proveedores");
  return res;
}
