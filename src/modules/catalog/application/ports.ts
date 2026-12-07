import type { Category, Dock, OperationSettings, TimeSlot } from "../domain/catalog";

export interface CatalogReader {
  docks(onlyActive?: boolean): Promise<Dock[]>;
  timeSlots(onlyActive?: boolean): Promise<TimeSlot[]>;
  categories(onlyActive?: boolean): Promise<Category[]>;
  settings(): Promise<OperationSettings>;
}

export interface CatalogWriter {
  saveDock(input: { id?: string; code: string; name: string; description?: string; sortOrder: number }): Promise<void>;
  saveTimeSlot(input: { id?: string; startTime: string; endTime: string }): Promise<void>;
  saveCategory(input: { id?: string; name: string }): Promise<void>;
  toggle(entity: "docks" | "time_slots" | "categories", id: string, active: boolean): Promise<void>;
  saveSettings(input: Omit<OperationSettings, "timezone">): Promise<void>;
}
