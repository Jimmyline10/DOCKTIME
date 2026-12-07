"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Save } from "lucide-react";
import type { Result } from "@/shared/lib/result";
import { cn } from "@/shared/lib/utils";
import { formatTime } from "@/shared/lib/dates";
import { Button } from "@/shared/ui/button";
import { Field, Input } from "@/shared/ui/form";
import { Badge, Table, Td, Th } from "@/shared/ui/primitives";
import { WEEKDAY_LABELS, type Category, type Dock, type OperationSettings, type TimeSlot } from "../../domain/catalog";
import { saveCategoryAction, saveDockAction, saveSettingsAction, saveTimeSlotAction, toggleCatalogAction } from "../actions";

function useSubmit() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (fn: () => Promise<Result>, msg: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(msg);
        setErrors({});
        after?.();
        router.refresh();
      } else {
        toast.error(res.error);
        setErrors(res.fieldErrors ?? {});
      }
    });
  return { pending, errors, submit };
}

function ToggleActive({ entity, id, active }: { entity: "docks" | "time_slots" | "categories"; id: string; active: boolean }) {
  const { pending, submit } = useSubmit();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => submit(() => toggleCatalogAction(entity, id, !active), active ? "Desactivado" : "Activado")}
      className={cn(
        "relative inline-flex h-5 w-9 items-center rounded-full transition disabled:opacity-50",
        active ? "bg-brand-600" : "bg-slate-300",
      )}
      aria-label={active ? "Desactivar" : "Activar"}
    >
      <span className={cn("inline-block h-4 w-4 rounded-full bg-white shadow transition", active ? "translate-x-4" : "translate-x-0.5")} />
    </button>
  );
}

export function DocksEditor({ docks }: { docks: Dock[] }) {
  const { pending, errors, submit } = useSubmit();
  const [editing, setEditing] = useState<Dock | null>(null);
  const [form, setForm] = useState({ code: "", name: "", description: "", sortOrder: "0" });

  const startEdit = (d: Dock | null) => {
    setEditing(d);
    setForm(d ? { code: d.code, name: d.name, description: d.description ?? "", sortOrder: String(d.sortOrder) } : { code: "", name: "", description: "", sortOrder: String(docks.length + 1) });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Table>
        <thead>
          <tr>
            <Th>Código</Th>
            <Th>Nombre</Th>
            <Th>Descripción</Th>
            <Th className="text-center">Orden</Th>
            <Th>Activo</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {docks.map((d) => (
            <tr key={d.id}>
              <Td className="font-mono font-semibold text-slate-900">{d.code}</Td>
              <Td className="font-medium text-slate-900">{d.name}</Td>
              <Td className="text-slate-500">{d.description ?? "—"}</Td>
              <Td className="text-center tabular-nums">{d.sortOrder}</Td>
              <Td>
                <ToggleActive entity="docks" id={d.id} active={d.isActive} />
              </Td>
              <Td className="text-right">
                <Button size="sm" variant="ghost" onClick={() => startEdit(d)}>
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="h-fit rounded-md border border-slate-200 bg-slate-50/60 p-5">
        <p className="mb-4 text-sm font-semibold text-slate-900">{editing ? `Editar ${editing.code}` : "Nuevo espacio"}</p>
        <div className="space-y-4">
          <div className="grid grid-cols-[100px_1fr] gap-3">
            <Field label="Código" required error={errors.code}>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="E5" invalid={!!errors.code} />
            </Field>
            <Field label="Nombre" required error={errors.name}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Espacio 5" invalid={!!errors.name} />
            </Field>
          </div>
          <Field label="Descripción">
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Opcional" />
          </Field>
          <Field label="Orden">
            <Input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          </Field>
          <div className="flex gap-2">
            {editing && (
              <Button variant="outline" onClick={() => startEdit(null)}>
                Cancelar
              </Button>
            )}
            <Button
              className="flex-1"
              loading={pending}
              onClick={() => submit(() => saveDockAction({ ...form, id: editing?.id }), "Espacio guardado", () => startEdit(null))}
            >
              {editing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {editing ? "Guardar" : "Agregar"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TimeSlotsEditor({ slots }: { slots: TimeSlot[] }) {
  const { pending, errors, submit } = useSubmit();
  const [editing, setEditing] = useState<TimeSlot | null>(null);
  const [form, setForm] = useState({ startTime: "", endTime: "" });
  const startEdit = (s: TimeSlot | null) => {
    setEditing(s);
    setForm(s ? { startTime: formatTime(s.startTime), endTime: formatTime(s.endTime) } : { startTime: "", endTime: "" });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Table>
        <thead>
          <tr>
            <Th>Inicio</Th>
            <Th>Fin</Th>
            <Th>Activo</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {slots.map((s) => (
            <tr key={s.id}>
              <Td className="font-mono font-semibold text-slate-900">{formatTime(s.startTime)}</Td>
              <Td className="font-mono">{formatTime(s.endTime)}</Td>
              <Td>
                <ToggleActive entity="time_slots" id={s.id} active={s.isActive} />
              </Td>
              <Td className="text-right">
                <Button size="sm" variant="ghost" onClick={() => startEdit(s)}>
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </Button>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="h-fit rounded-md border border-slate-200 bg-slate-50/60 p-5">
        <p className="mb-4 text-sm font-semibold text-slate-900">{editing ? "Editar horario" : "Nuevo horario"}</p>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Inicio" required error={errors.startTime}>
              <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} invalid={!!errors.startTime} />
            </Field>
            <Field label="Fin" required error={errors.endTime}>
              <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} invalid={!!errors.endTime} />
            </Field>
          </div>
          <div className="flex gap-2">
            {editing && (
              <Button variant="outline" onClick={() => startEdit(null)}>
                Cancelar
              </Button>
            )}
            <Button
              className="flex-1"
              loading={pending}
              onClick={() => submit(() => saveTimeSlotAction({ ...form, id: editing?.id }), "Horario guardado", () => startEdit(null))}
            >
              {editing ? "Guardar" : "Agregar"}
            </Button>
          </div>
          <p className="text-xs text-slate-500">Modificar un horario no altera las citas ya registradas (conservan su hora original).</p>
        </div>
      </div>
    </div>
  );
}

export function CategoriesEditor({ categories }: { categories: Category[] }) {
  const { pending, errors, submit } = useSubmit();
  const [name, setName] = useState("");
  return (
    <div className="space-y-5">
      <div className="flex max-w-lg items-start gap-2">
        <Field className="flex-1" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value.toUpperCase())} placeholder="Nueva categoría" invalid={!!errors.name} />
        </Field>
        <Button loading={pending} onClick={() => submit(() => saveCategoryAction({ name }), "Categoría agregada", () => setName(""))}>
          <Plus className="h-4 w-4" /> Agregar
        </Button>
      </div>
      <div className="flex flex-wrap gap-3">
        {categories.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 shadow-[var(--shadow-xs)]">
            <span className={cn("text-[13px] font-medium", c.isActive ? "text-slate-900" : "text-slate-400 line-through")}>{c.name}</span>
            <ToggleActive entity="categories" id={c.id} active={c.isActive} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsEditor({ settings }: { settings: OperationSettings }) {
  const { pending, errors, submit } = useSubmit();
  const [days, setDays] = useState<number[]>(settings.workingDays);
  const [form, setForm] = useState({
    minHoursAhead: String(settings.minHoursAhead),
    maxDaysAhead: String(settings.maxDaysAhead),
    cancelHoursAhead: String(settings.cancelHoursAhead),
    maxFileMb: String(settings.maxFileMb),
  });
  const fields: { key: keyof typeof form; label: string; hint: string }[] = [
    { key: "minHoursAhead", label: "Anticipación mínima (horas)", hint: "Tiempo mínimo antes del inicio para reservar." },
    { key: "maxDaysAhead", label: "Horizonte de reserva (días)", hint: "Hasta cuántos días a futuro se puede reservar." },
    { key: "cancelHoursAhead", label: "Límite de cancelación (horas)", hint: "Horas previas en que el proveedor aún puede cancelar." },
    { key: "maxFileMb", label: "Tamaño máximo de PDF (MB)", hint: "Límite por archivo adjunto." },
  ];

  return (
    <div className="max-w-3xl space-y-7">
      <div>
        <p className="mb-2 text-[13px] font-medium text-slate-700">Días laborables de recepción</p>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const on = days.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                className={cn(
                  "rounded-md border px-3.5 py-1.5 text-[13px] font-medium transition",
                  on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {WEEKDAY_LABELS[d]}
              </button>
            );
          })}
        </div>
        {errors.workingDays && <p className="mt-1 text-xs text-red-600">{errors.workingDays}</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint} error={errors[f.key]}>
            <Input type="number" min={0} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} invalid={!!errors[f.key]} />
          </Field>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Button loading={pending} onClick={() => submit(() => saveSettingsAction({ ...form, workingDays: days }), "Parámetros actualizados")}>
          <Save className="h-4 w-4" /> Guardar parámetros
        </Button>
        <Badge tone="slate" dot={false}>
          Zona horaria: {settings.timezone}
        </Badge>
      </div>
    </div>
  );
}
