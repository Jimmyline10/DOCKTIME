"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  Building2,
  CalendarDays,
  FileText,
  IdCard,
  Package,
  Plus,
  Trash2,
  Truck,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import { Modal } from "@/shared/ui/modal";
import { Button } from "@/shared/ui/button";
import { Field, Input, Select, Textarea } from "@/shared/ui/form";
import { Alert } from "@/shared/ui/primitives";
import { cn, formatBytes } from "@/shared/lib/utils";
import { formatLongDate, formatTime } from "@/shared/lib/dates";
import { isValidPlate, normalizePlate } from "../../domain/plate";
import type { DocumentType } from "../../domain/appointment";
import { supabaseDocumentUploader, type DocumentUploader } from "../../infrastructure/browser-document-uploader";
import { blockSlotAction, bookAppointmentAction } from "../actions";
import type { BookingContext, BoardDock, BoardSlot } from "./board-types";

export interface SelectedSlot {
  date: string;
  slot: BoardSlot;
  dock: BoardDock;
}

interface DocRow {
  key: string;
  number: string;
  file: File | null;
}

interface HelperRow {
  key: string;
  fullName: string;
  document: string;
}

const uid = () => Math.random().toString(36).slice(2);
const emptyDoc = (): DocRow => ({ key: uid(), number: "", file: null });
const emptyHelper = (): HelperRow => ({ key: uid(), fullName: "", document: "" });

type Errors = Record<string, string>;

function SectionTitle({ n, icon: Icon, title, hint }: { n: number; icon: typeof Truck; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-500/15 text-[11px] font-bold text-brand-300 ring-1 ring-brand-500/30">
          {n}
        </span>
        <Icon className="h-4 w-4 text-slate-400" />
        <h4 className="text-xs font-bold uppercase tracking-[0.1em] text-slate-200">{title}</h4>
      </div>
      {hint && <span className="text-[11px] uppercase tracking-wide text-slate-500">{hint}</span>}
    </div>
  );
}

function DocumentList({
  title,
  type,
  rows,
  setRows,
  errors,
  maxFileMb,
  required,
  placeholder,
}: {
  title: string;
  type: DocumentType;
  rows: DocRow[];
  setRows: (r: DocRow[]) => void;
  errors: Errors;
  maxFileMb: number;
  required: boolean;
  placeholder: string;
}) {
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const update = (key: string, patch: Partial<DocRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="rounded-xl border border-ink-700 bg-ink-900/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="label-caps !text-slate-300">
          {title}
          {required && <span className="ml-0.5 text-brand-400">*</span>}
        </p>
        <Button type="button" size="sm" variant="ghost" onClick={() => setRows([...rows, emptyDoc()])} disabled={rows.length >= 10}>
          <Plus className="h-3.5 w-3.5" /> Agregar
        </Button>
      </div>
      <div className="space-y-3">
        {rows.map((row, i) => {
          const numErr = errors[`${type}.${i}.number`];
          const fileErr = errors[`${type}.${i}.file`];
          return (
            <div key={row.key} className="grid gap-2 sm:grid-cols-[minmax(0,200px)_1fr_auto] sm:items-start">
              <div>
                <Input
                  value={row.number}
                  onChange={(e) => update(row.key, { number: e.target.value.toUpperCase() })}
                  placeholder={placeholder}
                  maxLength={30}
                  invalid={!!numErr}
                  aria-label={`Número de ${title.toLowerCase()} ${i + 1}`}
                />
                {numErr && <p className="mt-1 text-xs text-red-400">{numErr}</p>}
              </div>
              <div>
                <input
                  ref={(el) => {
                    inputs.current[row.key] = el;
                  }}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => update(row.key, { file: e.target.files?.[0] ?? null })}
                />
                <button
                  type="button"
                  onClick={() => inputs.current[row.key]?.click()}
                  className={cn(
                    "flex h-10 w-full items-center gap-2.5 rounded-lg border border-dashed px-3 text-left text-xs transition",
                    row.file
                      ? "border-brand-500/50 bg-brand-500/5 text-slate-200"
                      : fileErr
                        ? "border-red-500/60 text-red-300"
                        : "border-ink-500 text-slate-400 hover:border-accent-400 hover:text-slate-200",
                  )}
                >
                  {row.file ? <FileText className="h-4 w-4 shrink-0 text-red-400" /> : <Upload className="h-4 w-4 shrink-0" />}
                  <span className="min-w-0 flex-1 truncate font-semibold uppercase tracking-wide">
                    {row.file ? row.file.name : "Adjuntar PDF"}
                  </span>
                  {row.file ? (
                    <span className="shrink-0 text-[11px] text-slate-500">{formatBytes(row.file.size)}</span>
                  ) : (
                    <span className="shrink-0 text-[10px] text-slate-500">MÁX. {maxFileMb} MB</span>
                  )}
                </button>
                {fileErr && <p className="mt-1 text-xs text-red-400">{fileErr}</p>}
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                disabled={required && rows.length === 1}
                aria-label="Quitar documento"
                className="hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-xs text-slate-500">Sin documentos.</p>}
      </div>
    </div>
  );
}

export function BookingModal({
  selected,
  onClose,
  mode,
  context,
  uploader = supabaseDocumentUploader,
}: {
  selected: SelectedSlot | null;
  onClose: () => void;
  mode: "staff" | "supplier";
  context: BookingContext;
  uploader?: DocumentUploader;
}) {
  const router = useRouter();
  const staff = mode === "staff";
  const [tab, setTab] = useState<"book" | "block">("book");
  const [companyId, setCompanyId] = useState("");
  const [plate, setPlate] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverDocument, setDriverDocument] = useState("");
  const [helpers, setHelpers] = useState<HelperRow[]>([emptyHelper()]);
  const [pallets, setPallets] = useState("");
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [invoices, setInvoices] = useState<DocRow[]>([emptyDoc()]);
  const [guides, setGuides] = useState<DocRow[]>([emptyDoc()]);
  const [blockReason, setBlockReason] = useState("");
  const [blockScope, setBlockScope] = useState<"dock" | "slot" | "day">("dock");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selected) return;
    setTab("book");
    setCompanyId("");
    setPlate("");
    setDriverName("");
    setDriverDocument("");
    setHelpers([emptyHelper()]);
    setPallets("");
    setCategory("");
    setNotes("");
    setInvoices([emptyDoc()]);
    setGuides([emptyDoc()]);
    setBlockReason("");
    setBlockScope("dock");
    setErrors({});
    setFormError(null);
    setProgress(null);
  }, [selected]);

  const effectiveCompanyId = staff ? companyId : (context.company?.id ?? "");
  const maxBytes = context.maxFileMb * 1024 * 1024;

  const allDocs = useMemo(
    () => [
      ...invoices.map((d, i) => ({ ...d, type: "invoice" as const, index: i })),
      ...guides.map((d, i) => ({ ...d, type: "guide" as const, index: i })),
    ],
    [invoices, guides],
  );

  function validate(): Errors {
    const e: Errors = {};
    if (staff && !companyId) e.companyId = "Seleccione la empresa";
    if (!isValidPlate(normalizePlate(plate))) e.vehiclePlate = "Placa inválida (ej. ABC-123)";
    if (driverName.trim().length < 3) e.driverName = "Ingrese el nombre del conductor";
    helpers.forEach((h, i) => {
      if (h.fullName.trim().length < 3) e[`helpers.${i}.fullName`] = "Ingrese el nombre";
    });
    if (!staff && helpers.length === 0) e.helpers = "Registre al menos un estibador";
    const n = Number(pallets);
    if (!Number.isInteger(n) || n < 1 || n > 999) e.palletsQty = "Entre 1 y 999";
    if (!category) e.category = "Seleccione una categoría";
    for (const d of allDocs) {
      const hasAny = d.number.trim() || d.file;
      const mustFill = !staff && d.index === 0;
      if (!hasAny && !mustFill) continue;
      if (!/^[A-Z0-9-]{4,30}$/.test(d.number.trim())) e[`${d.type}.${d.index}.number`] = "N° inválido";
      if (!d.file) e[`${d.type}.${d.index}.file`] = "Adjunte el PDF";
      else if (d.file.type !== "application/pdf" && !d.file.name.toLowerCase().endsWith(".pdf"))
        e[`${d.type}.${d.index}.file`] = "Solo archivos PDF";
      else if (d.file.size > maxBytes) e[`${d.type}.${d.index}.file`] = `Máximo ${context.maxFileMb} MB`;
    }
    return e;
  }

  async function submitBooking() {
    if (!selected) return;
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      setFormError("Revise los campos marcados.");
      return;
    }

    setSubmitting(true);
    const uploaded: string[] = [];
    try {
      const docs = allDocs.filter((d) => d.file && d.number.trim());
      const payloadDocs = [];
      for (const [i, d] of docs.entries()) {
        setProgress(`Subiendo documentos ${i + 1} de ${docs.length}…`);
        const { path } = await uploader.upload(effectiveCompanyId, d.file!);
        uploaded.push(path);
        payloadDocs.push({ docType: d.type, docNumber: d.number.trim(), filePath: path, fileName: d.file!.name, fileSize: d.file!.size });
      }
      setProgress("Registrando cita…");
      const res = await bookAppointmentAction({
        dockId: selected.dock.id,
        timeSlotId: selected.slot.id,
        slotDate: selected.date,
        companyId: staff ? companyId : undefined,
        vehiclePlate: plate,
        driverName,
        driverDocument,
        helpers: helpers.filter((h) => h.fullName.trim()).map((h) => ({ fullName: h.fullName, document: h.document })),
        palletsQty: pallets,
        category,
        notes,
        documents: payloadDocs,
      });
      if (!res.ok) {
        await uploader.remove(uploaded).catch(() => undefined);
        setFormError(res.error);
        if (res.fieldErrors) setErrors(res.fieldErrors);
        return;
      }
      toast.success("Cita programada correctamente", {
        description: `${formatLongDate(selected.date).toUpperCase()} · ${formatTime(selected.slot.startTime)} · ${selected.dock.name}`,
      });
      onClose();
      router.refresh();
    } catch {
      await uploader.remove(uploaded).catch(() => undefined);
      setFormError("No se pudieron subir los documentos. Verifique su conexión e intente nuevamente.");
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  }

  async function submitBlock() {
    if (!selected) return;
    if (blockReason.trim().length < 3) {
      setErrors({ reason: "Indique el motivo" });
      return;
    }
    setSubmitting(true);
    const res = await blockSlotAction({
      date: selected.date,
      timeSlotId: blockScope === "day" ? undefined : selected.slot.id,
      dockId: blockScope === "dock" ? selected.dock.id : undefined,
      reason: blockReason,
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    toast.success("Espacio bloqueado");
    onClose();
    router.refresh();
  }

  if (!selected) return null;

  const banner = (
    <div className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-brand-100">
      <CalendarDays className="h-4 w-4 text-brand-400" />
      <span className="font-extrabold uppercase">{formatLongDate(selected.date)}</span>
      <span className="text-brand-300/70">·</span>
      <span className="font-semibold">
        {formatTime(selected.slot.startTime)} – {formatTime(selected.slot.endTime)}
      </span>
      <span className="text-brand-300/70">·</span>
      <span className="font-semibold uppercase">{selected.dock.name}</span>
    </div>
  );

  const footer =
    tab === "book" ? (
      <>
        {progress && <span className="mr-auto text-xs text-slate-400">{progress}</span>}
        <Button variant="outline" onClick={onClose} disabled={submitting}>
          Cancelar
        </Button>
        <Button variant="accent" onClick={submitBooking} loading={submitting}>
          Programar cita
        </Button>
      </>
    ) : (
      <>
        <Button variant="outline" onClick={onClose} disabled={submitting}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={submitBlock} loading={submitting}>
          Bloquear
        </Button>
      </>
    );

  return (
    <Modal
      open
      onClose={submitting ? () => undefined : onClose}
      size="xl"
      closeOnBackdrop={false}
      title={staff ? "Programar proveedor" : "Solicitar cita de recepción"}
      subtitle={
        staff
          ? "Registre la cita a nombre de un proveedor o bloquee el espacio."
          : "Complete los datos del transporte, personal y documentos de la entrega."
      }
      footer={footer}
    >
      {banner}

      {staff && (
        <div className="mb-6 inline-flex rounded-lg border border-ink-600 bg-ink-900 p-1">
          {(
            [
              ["book", "Programar cita", CalendarDays],
              ["block", "Bloquear espacio", Ban],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setFormError(null);
              }}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
                tab === key ? "bg-ink-700 text-white" : "text-slate-400 hover:text-slate-200",
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      )}

      {formError && (
        <Alert tone="red" className="mb-5">
          {formError}
        </Alert>
      )}

      {tab === "block" ? (
        <div className="space-y-5">
          <Field label="Alcance del bloqueo">
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["dock", `Solo ${selected.dock.name}`],
                  ["slot", "Todos los espacios del horario"],
                  ["day", "Todo el día"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold uppercase tracking-wide",
                    blockScope === value ? "border-red-500/60 bg-red-500/10 text-red-200" : "border-ink-600 text-slate-400",
                  )}
                >
                  <input type="radio" className="accent-red-500" checked={blockScope === value} onChange={() => setBlockScope(value)} />
                  {label}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Motivo" required error={errors.reason}>
            <Input value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Ej. Mantenimiento de andén" invalid={!!errors.reason} />
          </Field>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Empresa */}
          {staff ? (
            <Field label="Empresa proveedora" required error={errors.companyId}>
              <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} invalid={!!errors.companyId}>
                <option value="">Seleccione una empresa…</option>
                {context.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <div className="flex items-center gap-4 rounded-xl border border-ink-600 bg-ink-800/60 px-4 py-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400 ring-1 ring-accent-500/30">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="label-caps !text-[10px]">Empresa proveedora</p>
                <p className="truncate text-sm font-bold uppercase text-white">{context.company?.businessName}</p>
                <p className="text-xs text-slate-400">RUC {context.company?.ruc}</p>
              </div>
            </div>
          )}

          {/* 1. Transporte */}
          <section>
            <SectionTitle n={1} icon={Truck} title="Transporte" />
            <div className="grid gap-4 sm:grid-cols-[180px_1fr_200px]">
              <Field label="Placa del vehículo" required error={errors.vehiclePlate}>
                <Input
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  onBlur={() => setPlate(normalizePlate(plate))}
                  placeholder="ABC-123"
                  maxLength={10}
                  className="font-mono font-bold tracking-widest"
                  invalid={!!errors.vehiclePlate}
                />
              </Field>
              <Field label="Nombre del conductor" required error={errors.driverName}>
                <Input
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Nombres y apellidos"
                  icon={<UserRound className="h-4 w-4" />}
                  invalid={!!errors.driverName}
                />
              </Field>
              <Field label="DNI / Licencia">
                <Input
                  value={driverDocument}
                  onChange={(e) => setDriverDocument(e.target.value)}
                  placeholder="Opcional"
                  maxLength={15}
                  icon={<IdCard className="h-4 w-4" />}
                />
              </Field>
            </div>
          </section>

          {/* 2. Estibadores */}
          <section>
            <SectionTitle n={2} icon={Users} title="Personal de descarga (estibadores)" hint={`${helpers.length} registrado(s)`} />
            <div className="space-y-2">
              {helpers.map((h, i) => (
                <div key={h.key} className="grid gap-2 sm:grid-cols-[28px_1fr_200px_auto] sm:items-start">
                  <span className="hidden h-10 items-center justify-center text-xs font-bold text-slate-500 sm:flex">{i + 1}</span>
                  <div>
                    <Input
                      value={h.fullName}
                      onChange={(e) => setHelpers(helpers.map((x) => (x.key === h.key ? { ...x, fullName: e.target.value } : x)))}
                      placeholder="Nombre completo del estibador"
                      invalid={!!errors[`helpers.${i}.fullName`]}
                    />
                    {errors[`helpers.${i}.fullName`] && <p className="mt-1 text-xs text-red-400">{errors[`helpers.${i}.fullName`]}</p>}
                  </div>
                  <Input
                    value={h.document}
                    onChange={(e) => setHelpers(helpers.map((x) => (x.key === h.key ? { ...x, document: e.target.value } : x)))}
                    placeholder="DNI (opcional)"
                    maxLength={15}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="hover:text-red-300"
                    onClick={() => setHelpers(helpers.filter((x) => x.key !== h.key))}
                    disabled={!staff && helpers.length === 1}
                    aria-label="Quitar estibador"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {errors.helpers && <p className="text-xs text-red-400">{errors.helpers}</p>}
              <Button type="button" size="sm" variant="outline" onClick={() => setHelpers([...helpers, emptyHelper()])} disabled={helpers.length >= 10}>
                <Plus className="h-3.5 w-3.5" /> Agregar estibador
              </Button>
            </div>
          </section>

          {/* 3. Carga */}
          <section>
            <SectionTitle n={3} icon={Package} title="Carga" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cantidad de pallets aprox." required error={errors.palletsQty}>
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={pallets}
                  onChange={(e) => setPallets(e.target.value)}
                  placeholder="Ej. 15"
                  invalid={!!errors.palletsQty}
                />
              </Field>
              <Field label="Categoría" required error={errors.category}>
                <Select value={category} onChange={(e) => setCategory(e.target.value)} invalid={!!errors.category}>
                  <option value="">Seleccione…</option>
                  {context.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Observación (opcional)" className="mt-4">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={3} placeholder="Indicaciones adicionales para recepción" />
            </Field>
          </section>

          {/* 4. Documentos */}
          <section>
            <SectionTitle n={4} icon={FileText} title="Documentos de la entrega" hint="Formato PDF" />
            <div className="grid gap-4 lg:grid-cols-2">
              <DocumentList
                title="Facturas"
                type="invoice"
                rows={invoices}
                setRows={setInvoices}
                errors={errors}
                maxFileMb={context.maxFileMb}
                required={!staff}
                placeholder="F001-00012345"
              />
              <DocumentList
                title="Guías de remisión"
                type="guide"
                rows={guides}
                setRows={setGuides}
                errors={errors}
                maxFileMb={context.maxFileMb}
                required={!staff}
                placeholder="T001-00004567"
              />
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}
