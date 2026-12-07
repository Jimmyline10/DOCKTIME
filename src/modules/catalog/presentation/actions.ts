"use server";
import { revalidatePath } from "next/cache";
import { fail, type Result } from "@/shared/lib/result";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";

type Entity = "docks" | "time_slots" | "categories";

async function run(fn: (c: Awaited<ReturnType<typeof getContainer>>, actor: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>) => Promise<Result>) {
  const actor = await getSessionUser();
  if (!actor) return fail("Sesión expirada");
  const res = await fn(await getContainer(), actor);
  if (res.ok) {
    revalidatePath("/configuracion");
    revalidatePath("/agenda");
  }
  return res;
}

export async function saveDockAction(payload: unknown) {
  return run((c, a) => c.catalog.saveDock(a, payload));
}
export async function saveTimeSlotAction(payload: unknown) {
  return run((c, a) => c.catalog.saveTimeSlot(a, payload));
}
export async function saveCategoryAction(payload: unknown) {
  return run((c, a) => c.catalog.saveCategory(a, payload));
}
export async function toggleCatalogAction(entity: Entity, id: string, active: boolean) {
  if (!["docks", "time_slots", "categories"].includes(entity)) return fail("Entidad inválida");
  return run((c, a) => c.catalog.toggle(a, entity, id, active));
}
export async function saveSettingsAction(payload: unknown) {
  return run((c, a) => c.catalog.saveSettings(a, payload));
}
