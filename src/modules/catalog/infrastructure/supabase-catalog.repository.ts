import type { SupabaseServerClient } from "@/shared/lib/supabase/server";
import type { CatalogReader, CatalogWriter } from "../application/ports";
import type { Category, Dock, OperationSettings, TimeSlot } from "../domain/catalog";

const DEFAULT_SETTINGS: OperationSettings = {
  timezone: "America/Lima",
  workingDays: [1, 2, 3, 4, 5, 6],
  minHoursAhead: 2,
  maxDaysAhead: 30,
  cancelHoursAhead: 12,
  maxFileMb: 10,
};

export class SupabaseCatalogRepository implements CatalogReader, CatalogWriter {
  constructor(private readonly sb: SupabaseServerClient) {}

  async docks(onlyActive = true): Promise<Dock[]> {
    let q = this.sb.from("docks").select("id, code, name, description, is_active, sort_order").order("sort_order").order("code");
    if (onlyActive) q = q.eq("is_active", true);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      description: d.description,
      isActive: d.is_active,
      sortOrder: d.sort_order,
    }));
  }

  async timeSlots(onlyActive = true): Promise<TimeSlot[]> {
    let q = this.sb.from("time_slots").select("id, start_time, end_time, is_active").order("start_time");
    if (onlyActive) q = q.eq("is_active", true);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((s) => ({ id: s.id, startTime: s.start_time, endTime: s.end_time, isActive: s.is_active }));
  }

  async categories(onlyActive = true): Promise<Category[]> {
    let q = this.sb.from("categories").select("id, name, is_active").order("name");
    if (onlyActive) q = q.eq("is_active", true);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((c) => ({ id: c.id, name: c.name, isActive: c.is_active }));
  }

  async settings(): Promise<OperationSettings> {
    const { data } = await this.sb
      .from("settings")
      .select("timezone, working_days, min_hours_ahead, max_days_ahead, cancel_hours_ahead, max_file_mb")
      .eq("id", 1)
      .maybeSingle();
    if (!data) return DEFAULT_SETTINGS;
    return {
      timezone: data.timezone,
      workingDays: data.working_days,
      minHoursAhead: data.min_hours_ahead,
      maxDaysAhead: data.max_days_ahead,
      cancelHoursAhead: data.cancel_hours_ahead,
      maxFileMb: data.max_file_mb,
    };
  }

  async saveDock(input: { id?: string; code: string; name: string; description?: string; sortOrder: number }) {
    const row = { code: input.code, name: input.name, description: input.description || null, sort_order: input.sortOrder };
    const { error } = input.id
      ? await this.sb.from("docks").update(row).eq("id", input.id)
      : await this.sb.from("docks").insert(row);
    if (error) throw error;
  }

  async saveTimeSlot(input: { id?: string; startTime: string; endTime: string }) {
    const row = { start_time: input.startTime, end_time: input.endTime };
    const { error } = input.id
      ? await this.sb.from("time_slots").update(row).eq("id", input.id)
      : await this.sb.from("time_slots").insert(row);
    if (error) throw error;
  }

  async saveCategory(input: { id?: string; name: string }) {
    const { error } = input.id
      ? await this.sb.from("categories").update({ name: input.name }).eq("id", input.id)
      : await this.sb.from("categories").insert({ name: input.name });
    if (error) throw error;
  }

  async toggle(entity: "docks" | "time_slots" | "categories", id: string, active: boolean) {
    const { error } = await this.sb.from(entity).update({ is_active: active }).eq("id", id);
    if (error) throw error;
  }

  async saveSettings(input: Omit<OperationSettings, "timezone">) {
    const { error } = await this.sb
      .from("settings")
      .update({
        working_days: input.workingDays,
        min_hours_ahead: input.minHoursAhead,
        max_days_ahead: input.maxDaysAhead,
        cancel_hours_ahead: input.cancelHoursAhead,
        max_file_mb: input.maxFileMb,
      })
      .eq("id", 1);
    if (error) throw error;
  }
}
