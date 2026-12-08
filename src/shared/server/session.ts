import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { canOperate, isAdmin, isSecurity, isStaff, type SessionUser } from "@/modules/auth/domain/user";
import { getContainer } from "./container";

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const { session } = await getContainer();
  return session.currentUser();
});

/** Usuario autenticado; redirige a /login si no hay sesión. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Usuario autenticado y habilitado para operar. */
export async function requireActiveUser(): Promise<SessionUser> {
  const user = await requireUser();
  if (!canOperate(user)) redirect("/cuenta-pendiente");
  // Seguridad solo usa su app de portería.
  if (isSecurity(user)) redirect("/porteria");
  return user;
}

/** App de portería: seguridad y personal interno. */
export async function requireGateUser(): Promise<SessionUser> {
  const user = await requireUser();
  if (!canOperate(user)) redirect("/cuenta-pendiente");
  if (!isSecurity(user) && !isStaff(user)) redirect("/inicio");
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  const user = await requireActiveUser();
  if (!isStaff(user)) redirect("/panel");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireActiveUser();
  if (!isAdmin(user)) redirect("/panel");
  return user;
}
