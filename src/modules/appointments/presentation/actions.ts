"use server";

import { revalidatePath } from "next/cache";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";
import { canOperate } from "@/modules/auth/domain/user";
import { fail, type Result } from "@/shared/lib/result";
import { toUserMessage } from "@/shared/lib/errors";

function refresh() {
  revalidatePath("/agenda");
  revalidatePath("/citas", "layout");
  revalidatePath("/panel");
}

async function activeActor() {
  const user = await getSessionUser();
  if (!user) return null;
  return canOperate(user) ? user : null;
}

export async function bookAppointmentAction(payload: unknown): Promise<Result<{ id: string }>> {
  const actor = await activeActor();
  if (!actor) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const { appointments } = await getContainer();
  const res = await appointments.book(actor, payload);
  if (res.ok) refresh();
  return res;
}

export async function changeStatusAction(payload: unknown): Promise<Result> {
  const actor = await activeActor();
  if (!actor) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const { appointments } = await getContainer();
  const res = await appointments.changeStatus(actor, payload);
  if (res.ok) refresh();
  return res;
}

export async function cancelOwnAppointmentAction(payload: unknown): Promise<Result> {
  const actor = await activeActor();
  if (!actor) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const { appointments } = await getContainer();
  const res = await appointments.cancelOwn(payload);
  if (res.ok) refresh();
  return res;
}

export async function blockSlotAction(payload: unknown): Promise<Result> {
  const actor = await activeActor();
  if (!actor) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const { appointments } = await getContainer();
  const res = await appointments.blockSlot(actor, payload);
  if (res.ok) refresh();
  return res;
}

export async function unblockSlotAction(id: string): Promise<Result> {
  const actor = await activeActor();
  if (!actor) return fail(toUserMessage("USER_NOT_ACTIVE"));
  const { appointments } = await getContainer();
  const res = await appointments.unblockSlot(actor, id);
  if (res.ok) refresh();
  return res;
}
