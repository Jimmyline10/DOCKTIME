import { isAdmin, type SessionUser } from "@/modules/auth/domain/user";
import { toUserMessage } from "@/shared/lib/errors";
import { fail, ok, zodFieldErrors, type Result } from "@/shared/lib/result";
import { categorySchema, dockSchema, settingsSchema, timeSlotSchema } from "../domain/catalog";
import type { CatalogReader, CatalogWriter } from "./ports";

type Entity = "docks" | "time_slots" | "categories";

export class CatalogService {
  constructor(
    private readonly reader: CatalogReader,
    private readonly writer: CatalogWriter,
  ) {}

  docks = (onlyActive = true) => this.reader.docks(onlyActive);
  timeSlots = (onlyActive = true) => this.reader.timeSlots(onlyActive);
  categories = (onlyActive = true) => this.reader.categories(onlyActive);
  settings = () => this.reader.settings();

  private async guarded(actor: SessionUser, run: () => Promise<void>): Promise<Result> {
    if (!isAdmin(actor)) return fail(toUserMessage("FORBIDDEN"));
    try {
      await run();
      return ok(undefined);
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? "");
      if (/duplicate key|unique/i.test(msg)) return fail("Ya existe un registro con esos datos.");
      return fail(toUserMessage(e));
    }
  }

  saveDock(actor: SessionUser, raw: unknown) {
    const p = dockSchema.safeParse(raw);
    if (!p.success) return Promise.resolve(fail("Revise los datos", zodFieldErrors(p.error.issues)));
    return this.guarded(actor, () => this.writer.saveDock(p.data));
  }

  saveTimeSlot(actor: SessionUser, raw: unknown) {
    const p = timeSlotSchema.safeParse(raw);
    if (!p.success) return Promise.resolve(fail("Revise los datos", zodFieldErrors(p.error.issues)));
    return this.guarded(actor, () => this.writer.saveTimeSlot(p.data));
  }

  saveCategory(actor: SessionUser, raw: unknown) {
    const p = categorySchema.safeParse(raw);
    if (!p.success) return Promise.resolve(fail("Revise los datos", zodFieldErrors(p.error.issues)));
    return this.guarded(actor, () => this.writer.saveCategory(p.data));
  }

  toggle(actor: SessionUser, entity: Entity, id: string, active: boolean) {
    return this.guarded(actor, () => this.writer.toggle(entity, id, active));
  }

  saveSettings(actor: SessionUser, raw: unknown) {
    const p = settingsSchema.safeParse(raw);
    if (!p.success) return Promise.resolve(fail("Revise los datos", zodFieldErrors(p.error.issues)));
    const workingDays = [...new Set(p.data.workingDays)].sort();
    return this.guarded(actor, () => this.writer.saveSettings({ ...p.data, workingDays }));
  }
}
