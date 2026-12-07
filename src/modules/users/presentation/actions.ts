"use server";
import { revalidatePath } from "next/cache";
import type { AccountStatus, Role } from "@/modules/auth/domain/user";
import { fail, type Result } from "@/shared/lib/result";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";

function refresh() {
  revalidatePath("/usuarios");
  revalidatePath("/proveedores");
}

export async function setUserStatusAction(id: string, status: AccountStatus): Promise<Result> {
  const actor = await getSessionUser();
  if (!actor) return fail("Sesión expirada");
  const { users } = await getContainer();
  const res = await users.setStatus(actor, id, status);
  if (res.ok) refresh();
  return res;
}

export async function setUserRoleAction(id: string, role: Role): Promise<Result> {
  const actor = await getSessionUser();
  if (!actor) return fail("Sesión expirada");
  const { users } = await getContainer();
  const res = await users.setRole(actor, id, role);
  if (res.ok) refresh();
  return res;
}

export async function createStaffUserAction(payload: unknown): Promise<Result> {
  const actor = await getSessionUser();
  if (!actor) return fail("Sesión expirada");
  const { users } = await getContainer();
  const res = await users.createStaff(actor, payload);
  if (res.ok) refresh();
  return res;
}
