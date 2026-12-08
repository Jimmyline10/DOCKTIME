"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getContainer } from "@/shared/server/container";
import { env } from "@/shared/lib/env";
import type { Result } from "@/shared/lib/result";

export type FormState = (Result<unknown> & { values?: Record<string, string> }) | null;

const values = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([k, v]) => typeof v === "string" && !k.toLowerCase().includes("password"))) as Record<
    string,
    string
  >;

export async function signInAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  const res = await auth.signIn(Object.fromEntries(fd));
  if (!res.ok) return { ...res, values: values(fd) };
  const next = String(fd.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/inicio");
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  const res = await auth.register(Object.fromEntries(fd), `${env.siteUrl}/auth/confirm`);
  if (!res.ok) return { ...res, values: values(fd) };
  // Siempre se exige confirmar el correo antes del primer ingreso.
  if (!res.data.needsConfirmation) await auth.signOut();
  return { ...res, values: { email: String(fd.get("email") ?? "").trim().toLowerCase() } };
}

export async function requestRecoveryAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  const res = await auth.requestRecovery(Object.fromEntries(fd));
  return { ...res, values: values(fd) };
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  const res = await auth.resetPassword(Object.fromEntries(fd));
  if (!res.ok) return { ...res, values: values(fd) };
  redirect("/login?reset=1");
}

export async function signOutAction() {
  const { auth } = await getContainer();
  await auth.signOut();
  redirect("/login");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  const res = await auth.updateProfile(Object.fromEntries(fd));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const { auth } = await getContainer();
  return auth.changePassword(Object.fromEntries(fd));
}

export async function setAvatarAction(url: string | null) {
  const { auth } = await getContainer();
  const res = await auth.setAvatar(url);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
