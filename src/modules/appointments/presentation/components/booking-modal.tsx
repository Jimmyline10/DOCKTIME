"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  IdCard,
  Package,
  Plus,
  RefreshCw,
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
import { capitalize, cn, formatBytes } from "@/shared/lib/utils";
import { formatLongDate, formatTime } from "@/shared/lib/dates";
import { normalizePlate } from "../../domain/plate";
import {
  collapse,
  dniError,
  docNumberError,
  isRealPdf,
  licenseError,
  notesError,
  palletsError,
  PDF_MAX_NAME,
  personError,
  plateError,
} from "../../domain/booking-rules";
import type { DocumentType } from "../../domain/appointment";
import { supabaseDocumentUploader, type DocumentUploader } from "../../infrastructure/browser-document-uploader";
import { blockSlotAction, bookAppointmentAction } from "../actions";
import type { BookingContext, BoardDock, BoardSlot } from "./board-types";
import { PdfPreview } from "./pdf-preview";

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

/* Filtros de escritura: impiden caracteres no válidos mientras se escribe. */
const onlyDigits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const nameChars = (v: string) => v.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]/g, "").replace(/\s{2,}/g, " ").slice(0, 80);
const plateChars = (v: string) => v.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8);
const licenseChars = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 9);
const docChars = (v: string) => v.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 13);

type Errors = Record<string, string>;

function SectionTitle({ n, icon: Icon, title, hint }: { n: number; icon: typeof Truck; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
      <div className="flex items-center gap-2.5">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">{n}</span>
        <Icon className="h-4 w-4 text-slate-400" />
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      </div>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </div>
  );
}

const FieldError = ({ msg }: { msg?: string }) => (msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : null);

function DocumentList({
  title,
  type,
  rows,
  setRows,
  errors,
  maxFileMb,
  required,
  placeholder,
  onBlurField,
  onPreview,
  onFileError,
}: {
  title: string;
  type: DocumentType;
  rows: DocRow[];
  setRows: (r: DocRow[]) => void;
  errors: Errors;
  maxFileMb: number;
  required: boolean;
  placeholder: string;
  onBlurField: (key: string) => void;
  onPreview: (file: File, title: string) => void;
  onFileError: (rowKey: string, key: string, msg: string | null) => void;
}) {
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const update = (key: string, patch: Partial<DocRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const singular = type === "invoice" ? "Factura" : "Guía de remisión";

  /** Valida el archivo al elegirlo: tipo, firma real de PDF, tamaño y nombre. Si falla, no se adjunta. */
  async function pick(row: DocRow, i: number, file: File | undefined) {
    const errKey = `${type}.${i}.file`;
    if (!file) return;
    let msg: string | null = null;
    if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) msg = "Solo se permiten archivos PDF";
    else if (file.size === 0) msg = "El archivo está vacío";
    else if (file.size > maxFileMb * 1024 * 1024) msg = `El archivo pesa ${formatBytes(file.size)}; máximo ${maxFileMb} MB`;
    else if (file.name.length > PDF_MAX_NAME) msg = `Nombre de archivo muy largo (máx. ${PDF_MAX_NAME} caracteres)`;
    else if (!(await isRealPdf(file))) msg = "El archivo no es un PDF válido (puede estar dañado o renombrado)";
    onFileError(row.key, errKey, msg);
    if (!msg) update(row.key, { file });
  }

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[13px] font-medium text-slate-700">
          {title}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </p>
        <Button type="button" size="sm" variant="ghost" onClick={() => setRows([...rows, emptyDoc()])} disabled={rows.length >= 10}>
          <Plus className="h-3.5 w-3.5" /> Agregar
        </Button>
      </div>
      <div className="space-y-4">
        {rows.map((row, i) => {
          const numErr = errors[`${type}.${i}.number`];
          const fileErr = errors[`${type}.${i}.file`];
          return (
            <div key={row.key} className="space-y-2">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    value={row.number}
                    onChange={(e) => update(row.key, { number: docChars(e.target.value) })}
                    onBlur={() => onBlurField(`${type}.${i}.number`)}
                    placeholder={placeholder}
                    maxLength={13}
                    autoComplete="off"
                    className="font-mono"
                    invalid={!!numErr}
                    aria-label={`Número de ${singular.toLowerCase()} ${i + 1}`}
                  />
                  <FieldError msg={numErr} />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                  disabled={required && rows.length === 1}
                  aria-label="Quitar documento"
                  className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <input
                ref={(el) => {
                  inputs.current[row.key] = el;
                }}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  void pick(row, i, e.target.files?.[0]);
                  e.target.value = ""; // permite volver a elegir el mismo archivo
                }}
              />
              {row.file ? (
                <div className="flex items-center gap-2 rounded-md border border-emerald-300 bg-white px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => onPreview(row.file!, `${singular} ${row.number || ""}`.trim())}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    title="Ver vista previa"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-red-50 text-red-600">
                      <FileText className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-slate-800">{row.file.name}</span>
                      <span className="flex items-center gap-1 text-[11px] text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> PDF válido · {formatBytes(row.file.size)}
                      </span>
                    </span>
                  </button>
                  <Button type="button" size="sm" variant="outline" onClick={() => onPreview(row.file!, `${singular} ${row.number || ""}`.trim())}>
                    <Eye className="h-3.5 w-3.5" /> Ver
                  </Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => inputs.current[row.key]?.click()} aria-label="Cambiar archivo" title="Cambiar archivo">
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => inputs.current[row.key]?.click()}
                  className={cn(
                    "flex h-10 w-full items-center gap-2.5 rounded-md border border-dashed bg-white px-3 text-left text-[13px] transition",
                    fileErr ? "border-red-400 text-red-600" : "border-slate-300 text-slate-500 hover:border-brand-500 hover:text-brand-700",
                  )}
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">Adjuntar PDF</span>
                  <span className="shrink-0 text-xs text-slate-400">Máx. {maxFileMb} MB</span>
                </button>
              )}
              <FieldError msg={fileErr} />
            </div>
          );
        })}
        {rows.length === 0 && <p className="text-[13px] text-slate-500">Sin documentos.</p>}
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
  const [driverLicense, setDriverLicense] = useState("");
  const [helpers, setHelpers] = useState<HelperRow[]>([emptyHelper()]);
  const [pallets, setPallets] = useState("");
  const [category, setCategory] = useState("");
  const [notes, setNotes] = useState("");
  const [invoices, setInvoices] = useState<DocRow[]>([emptyDoc()]);
  const [guides, setGuides] = useState<DocRow[]>([emptyDoc()]);
  const [blockReason, setBlockReason] = useState("");
  const [blockScope, setBlockScope] = useState<"dock" | "slot" | "day">("dock");
  const [errors, setErrors] = useState<Errors>({});
  const [fileErrors, setFileErrors] = useState<Errors>({});
  const [attempted, setAttempted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<{ file: File; title: string } | null>(null);

  useEffect(() => {
    if (!selected) return;
    setTab("book");
    setCompanyId("");
    setPlate("");
    setDriverName("");
    setDriverDocument("");
    setDriverLicense("");
    setHelpers([emptyHelper()]);
    setPallets("");
    setCategory("");
    setNotes("");
    setInvoices([emptyDoc()]);
    setGuides([emptyDoc()]);
    setBlockReason("");
    setBlockScope("dock");
    setErrors({});
    setFileErrors({});
    setAttempted(false);
    setFormError(null);
    setProgress(null);
    setPreview(null);
  }, [selected]);

  const effectiveCompanyId = staff ? companyId : (context.company?.id ?? "");

  const allDocs = useMemo(
    () => [
      ...invoices.map((d, i) => ({ ...d, type: "invoice" as const, index: i })),
      ...guides.map((d, i) => ({ ...d, type: "guide" as const, index: i })),
    ],
    [invoices, guides],
  );

  /** Validación completa (las mismas reglas que aplica el servidor). */
  const validate = useCallback((): Errors => {
    const e: Errors = {};
    const set = (k: string, msg: string | null) => msg && (e[k] = msg);
    if (staff && !companyId) e.companyId = "Seleccione la empresa";
    set("vehiclePlate", plateError(normalizePlate(plate)));
    set("driverName", personError(driverName, "el nombre del conductor"));
    set("driverDocument", dniError(driverDocument, true));
    set("driverLicense", licenseError(driverLicense));

    const dnis = new Map<string, string>();
    if (!dniError(driverDocument, true)) dnis.set(driverDocument.trim(), "driverDocument");
    const names = new Set<string>();
    helpers.forEach((h, i) => {
      set(`helpers.${i}.fullName`, personError(h.fullName, "el nombre del estibador"));
      set(`helpers.${i}.document`, dniError(h.document, false));
      const n = collapse(h.fullName).toUpperCase();
      if (n && names.has(n)) e[`helpers.${i}.fullName`] = "Estibador repetido";
      names.add(n);
      const d = h.document.trim();
      if (d && !dniError(d, false)) {
        if (dnis.has(d)) e[`helpers.${i}.document`] = dnis.get(d) === "driverDocument" ? "Es el mismo DNI del conductor" : "DNI repetido";
        dnis.set(d, `helpers.${i}`);
      }
    });
    if (!staff && helpers.length === 0) e.helpers = "Registre al menos un estibador";
    set("palletsQty", palletsError(pallets));
    if (!category || !context.categories.includes(category)) e.category = "Seleccione una categoría de la lista";
    set("notes", notesError(notes));

    const seen = new Set<string>();
    for (const d of allDocs) {
      const hasAny = d.number.trim() || d.file;
      const mustFill = !staff && d.index === 0;
      if (!hasAny && !mustFill) continue;
      const k = `${d.type}.${d.index}`;
      set(`${k}.number`, docNumberError(d.type, d.number));
      const id = `${d.type}:${d.number.trim()}`;
      if (d.number.trim() && seen.has(id)) e[`${k}.number`] = "Número repetido";
      seen.add(id);
      if (fileErrors[d.key]) e[`${k}.file`] = fileErrors[d.key];
      else if (!d.file) e[`${k}.file`] = "Adjunte el PDF";
    }
    return e;
  }, [staff, companyId, plate, driverName, driverDocument, driverLicense, helpers, pallets, category, notes, allDocs, fileErrors, context.categories]);

  // Tras el primer intento de envío, los errores se actualizan en vivo mientras se corrige.
  useEffect(() => {
    if (attempted) setErrors(validate());
  }, [attempted, validate]);

  /** Valida un solo campo al salir de él (sin marcar en rojo lo que aún no se ha tocado). */
  const blurField = (key: string) =>
    setErrors((prev) => {
      const msg = validate()[key];
      const next = { ...prev };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });

  const onFileError = (rowKey: string, key: string, msg: string | null) => {
    setFileErrors((prev) => {
      const next = { ...prev };
      if (msg) next[rowKey] = msg;
      else delete next[rowKey];
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      if (msg) next[key] = msg;
      else delete next[key];
      return next;
    });
  };

  const errorCount = Object.keys(errors).length;

  async function submitBooking() {
    if (!selected) return;
    setFormError(null);
    setAttempted(true);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      setFormError(`Revise ${Object.keys(e).length === 1 ? "el campo marcado" : `los ${Object.keys(e).length} campos marcados`} en rojo.`);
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
        vehiclePlate: normalizePlate(plate),
        driverName: collapse(driverName),
        driverDocument: driverDocument.trim(),
        driverLicense: driverLicense.trim(),
        helpers: helpers.map((h) => ({ fullName: collapse(h.fullName), document: h.document.trim() })),
        palletsQty: pallets,
        category,
        notes: notes.trim(),
        documents: payloadDocs,
      });
      if (!res.ok) {
        await uploader.remove(uploaded).catch(() => undefined);
        setFormError(res.error);
        if (res.fieldErrors) setErrors((prev) => ({ ...prev, ...res.fieldErrors }));
        return;
      }
      toast.success("Cita programada correctamente", {
        description: `${formatLongDate(selected.date)} · ${formatTime(selected.slot.startTime)} · ${selected.dock.name}`,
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
    <div className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-brand-200 bg-brand-50 px-4 py-2.5 text-[13px] text-brand-900">
      <CalendarDays className="h-4 w-4 text-brand-600" />
      <span className="font-semibold">{capitalize(formatLongDate(selected.date))}</span>
      <span className="text-brand-300">·</span>
      <span className="font-medium tabular-nums">
        {formatTime(selected.slot.startTime)} – {formatTime(selected.slot.endTime)}
      </span>
      <span className="text-brand-300">·</span>
      <span className="font-medium">{selected.dock.name}</span>
    </div>
  );

  const footer =
    tab === "book" ? (
      <>
        {progress ? (
          <span className="mr-auto text-xs text-slate-500">{progress}</span>
        ) : (
          attempted &&
          errorCount > 0 && (
            <span className="mr-auto text-xs font-medium text-red-600">
              {errorCount} {errorCount === 1 ? "campo por corregir" : "campos por corregir"}
            </span>
          )
        )}
        <Button variant="outline" onClick={onClose} disabled={submitting}>
          Cancelar
        </Button>
        <Button onClick={submitBooking} loading={submitting}>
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
    <>
      <Modal
        open
        onClose={submitting || preview ? () => undefined : onClose}
        size="xl"
        closeOnBackdrop={false}
        title={staff ? "Programar proveedor" : "Solicitar cita de recepción"}
        subtitle={staff ? "Registre la cita a nombre de un proveedor o bloquee el espacio." : "Complete los datos del transporte, personal y documentos de la entrega."}
        footer={footer}
      >
        {banner}

        {staff && (
          <div className="mb-6 inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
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
                  "flex items-center gap-2 rounded px-3 py-1.5 text-[13px] font-medium transition",
                  tab === key ? "bg-white text-slate-900 shadow-[var(--shadow-xs)]" : "text-slate-500 hover:text-slate-800",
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
                      "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-[13px] transition",
                      blockScope === value ? "border-red-300 bg-red-50 font-medium text-red-800" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    <input type="radio" className="accent-red-600" checked={blockScope === value} onChange={() => setBlockScope(value)} />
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
                <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} onBlur={() => blurField("companyId")} invalid={!!errors.companyId}>
                  <option value="">Seleccione una empresa…</option>
                  {context.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="flex items-center gap-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-slate-500 ring-1 ring-slate-200">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Empresa proveedora</p>
                  <p className="truncate text-[13px] font-semibold text-slate-900">{context.company?.businessName}</p>
                  <p className="text-xs text-slate-500">RUC {context.company?.ruc}</p>
                </div>
              </div>
            )}

            {/* 1. Transporte */}
            <section>
              <SectionTitle n={1} icon={Truck} title="Transporte" />
              <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
                <Field label="Placa del vehículo" required error={errors.vehiclePlate}>
                  <Input
                    value={plate}
                    onChange={(e) => setPlate(plateChars(e.target.value))}
                    onBlur={() => {
                      setPlate(normalizePlate(plate));
                      blurField("vehiclePlate");
                    }}
                    placeholder="ABC-123"
                    maxLength={8}
                    autoComplete="off"
                    className="font-mono font-semibold tracking-wider"
                    invalid={!!errors.vehiclePlate}
                  />
                </Field>
                <Field label="Nombre del conductor" required error={errors.driverName}>
                  <Input
                    value={driverName}
                    onChange={(e) => setDriverName(nameChars(e.target.value))}
                    onBlur={() => {
                      setDriverName(collapse(driverName));
                      blurField("driverName");
                    }}
                    placeholder="Nombres y apellidos"
                    maxLength={80}
                    autoComplete="off"
                    icon={<UserRound className="h-4 w-4" />}
                    invalid={!!errors.driverName}
                  />
                </Field>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="DNI del conductor" required error={errors.driverDocument} hint="8 dígitos">
                  <Input
                    value={driverDocument}
                    onChange={(e) => setDriverDocument(onlyDigits(e.target.value, 8))}
                    onBlur={() => blurField("driverDocument")}
                    placeholder="Ej. 45678912"
                    inputMode="numeric"
                    maxLength={8}
                    autoComplete="off"
                    className="font-mono tracking-wider"
                    icon={<IdCard className="h-4 w-4" />}
                    invalid={!!errors.driverDocument}
                  />
                </Field>
                <Field label="Licencia de conducir (opcional)" error={errors.driverLicense} hint="1 letra + 8 dígitos">
                  <Input
                    value={driverLicense}
                    onChange={(e) => setDriverLicense(licenseChars(e.target.value))}
                    onBlur={() => blurField("driverLicense")}
                    placeholder="Ej. Q45678912"
                    maxLength={9}
                    autoComplete="off"
                    className="font-mono tracking-wider"
                    icon={<IdCard className="h-4 w-4" />}
                    invalid={!!errors.driverLicense}
                  />
                </Field>
              </div>
            </section>

            {/* 2. Estibadores */}
            <section>
              <SectionTitle n={2} icon={Users} title="Personal de descarga (estibadores)" hint={`${helpers.length} de 10`} />
              <div className="space-y-2">
                {helpers.map((h, i) => {
                  const nameErr = errors[`helpers.${i}.fullName`];
                  const docErr = errors[`helpers.${i}.document`];
                  return (
                    <div key={h.key} className="grid gap-2 sm:grid-cols-[28px_1fr_180px_auto] sm:items-start">
                      <span className="hidden h-9 items-center justify-center text-xs font-medium tabular-nums text-slate-400 sm:flex">{i + 1}</span>
                      <div>
                        <Input
                          value={h.fullName}
                          onChange={(e) => setHelpers(helpers.map((x) => (x.key === h.key ? { ...x, fullName: nameChars(e.target.value) } : x)))}
                          onBlur={() => blurField(`helpers.${i}.fullName`)}
                          placeholder="Nombre completo del estibador"
                          maxLength={80}
                          autoComplete="off"
                          invalid={!!nameErr}
                        />
                        <FieldError msg={nameErr} />
                      </div>
                      <div>
                        <Input
                          value={h.document}
                          onChange={(e) => setHelpers(helpers.map((x) => (x.key === h.key ? { ...x, document: onlyDigits(e.target.value, 8) } : x)))}
                          onBlur={() => blurField(`helpers.${i}.document`)}
                          placeholder="DNI (opcional)"
                          inputMode="numeric"
                          maxLength={8}
                          autoComplete="off"
                          className="font-mono"
                          invalid={!!docErr}
                        />
                        <FieldError msg={docErr} />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                        onClick={() => setHelpers(helpers.filter((x) => x.key !== h.key))}
                        disabled={!staff && helpers.length === 1}
                        aria-label="Quitar estibador"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
                {errors.helpers && <p className="text-xs text-red-600">{errors.helpers}</p>}
                <Button type="button" size="sm" variant="outline" onClick={() => setHelpers([...helpers, emptyHelper()])} disabled={helpers.length >= 10}>
                  <Plus className="h-3.5 w-3.5" /> Agregar estibador
                </Button>
              </div>
            </section>

            {/* 3. Carga */}
            <section>
              <SectionTitle n={3} icon={Package} title="Carga" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Cantidad de pallets aprox." required error={errors.palletsQty} hint="1 a 999">
                  <Input
                    value={pallets}
                    onChange={(e) => setPallets(onlyDigits(e.target.value, 3))}
                    onBlur={() => blurField("palletsQty")}
                    placeholder="Ej. 15"
                    inputMode="numeric"
                    maxLength={3}
                    autoComplete="off"
                    invalid={!!errors.palletsQty}
                  />
                </Field>
                <Field label="Categoría" required error={errors.category}>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)} onBlur={() => blurField("category")} invalid={!!errors.category}>
                    <option value="">Seleccione…</option>
                    {context.categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field label="Observación (opcional)" className="mt-4" error={errors.notes} hint={`${notes.length}/500`}>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value.slice(0, 500))}
                  onBlur={() => blurField("notes")}
                  maxLength={500}
                  rows={3}
                  placeholder="Indicaciones adicionales para recepción"
                  invalid={!!errors.notes}
                />
              </Field>
            </section>

            {/* 4. Documentos */}
            <section>
              <SectionTitle n={4} icon={FileText} title="Documentos de la entrega" hint="PDF · puede revisarlos antes de enviar" />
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
                  onBlurField={blurField}
                  onPreview={(file, title) => setPreview({ file, title })}
                  onFileError={onFileError}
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
                  onBlurField={blurField}
                  onPreview={(file, title) => setPreview({ file, title })}
                  onFileError={onFileError}
                />
              </div>
            </section>
          </div>
        )}
      </Modal>
      <PdfPreview file={preview?.file ?? null} title={preview?.title ?? ""} onClose={() => setPreview(null)} />
    </>
  );
}
