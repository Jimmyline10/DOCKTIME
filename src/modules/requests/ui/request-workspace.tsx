"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCheck,
  ClipboardList,
  FileText,
  History,
  Package,
  Send,
  Star,
  Trash2,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { formatDateTime } from "@/shared/lib/dates";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Field, Textarea } from "@/shared/ui/form";
import { Modal } from "@/shared/ui/modal";
import { ResponsiveTable } from "@/shared/ui/responsive-table";
import { Alert, Badge, Card, EmptyState } from "@/shared/ui/primitives";
import {
  CARGO_DOCS,
  DOC_LABEL,
  DOC_STATUS_META,
  REQUEST_STATUS_META,
  VEHICLE_DOCS,
  VEHICLE_KIND_LABEL,
  VISITOR_DOCS,
  VISITOR_TYPE_LABEL,
  type DocKind,
  type RequestStatus,
} from "../domain/catalog";
import type { RequestDetail, RequestDocument } from "../server/queries";
import {
  approveAllDocumentsAction,
  cancelRequestAction,
  finalizeReviewAction,
  removeVehicleAction,
  removeVisitorAction,
  submitRequestAction,
} from "../server/actions";
import { DocSlot } from "./doc-slot";
import { VehicleModal, VisitorModal } from "./people-forms";
import { AppointmentQr } from "./qr-code";
import { RequestDataForm } from "./request-data-form";

/* ------------------------------------------------------------------ Stepper */

const STEPS = ["Datos", "Documentación", "Revisión Vega", "Cupo y QR"] as const;

/** Paso actual (1..4). Borrador sin documentos = paso 1 (Datos). */
function stepOf(s: RequestStatus): number {
  if (s === "draft" || s === "observed") return 2;
  if (s === "in_review") return 3;
  if (s === "approved" || s === "scheduled") return 4;
  return 0;
}

export function RequestStepper({ status, step }: { status: RequestStatus; step?: number }) {
  const current = step ?? stepOf(status);
  return (
    <ol className="mx-auto flex w-full max-w-3xl items-start">
      {STEPS.map((label, i) => {
        const done = current > i + 1 || status === "scheduled";
        const active = current === i + 1 && status !== "scheduled";
        return (
          <li key={label} className="flex flex-1 items-start last:flex-none">
            <div className="flex w-16 flex-col items-center text-center sm:w-24">
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold shadow-sm sm:h-11 sm:w-11 sm:text-base",
                  done ? "bg-brand-600 text-white" : active ? "bg-brand-800 text-white ring-4 ring-brand-200" : "bg-slate-200 text-slate-500",
                )}
              >
                {done ? <Check className="h-5 w-5" /> : i + 1}
              </span>
              <span className={cn("mt-1.5 text-[11px] leading-tight sm:text-[13px]", active ? "font-bold text-slate-900" : done ? "font-semibold text-slate-700" : "text-slate-400")}>{label}</span>
            </div>
            {i < STEPS.length - 1 && <span className={cn("mt-[18px] h-1 flex-1 rounded-full sm:mt-[22px]", done ? "bg-brand-600" : "bg-slate-200")} />}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ Workspace */

const TAB_IDS = ["datos", "personas", "unidades", "carga", "resumen"] as const;
type Tab = (typeof TAB_IDS)[number];
export const isRequestTab = (v: unknown): v is Tab => typeof v === "string" && (TAB_IDS as readonly string[]).includes(v);

export function RequestWorkspace({
  request: r,
  staff,
  categories,
  initialTab,
}: {
  request: RequestDetail;
  staff: boolean;
  categories: string[];
  /** Pestaña recordada en la URL (?tab=…): se mantiene al guardar, refrescar o agregar registros. */
  initialTab?: string;
}) {
  const router = useRouter();
  const editable = !staff && (r.status === "draft" || r.status === "observed");
  const reviewable = staff && r.status === "in_review";
  const [tab, setTab] = useState<Tab>(() => (isRequestTab(initialTab) ? initialTab : editable && r.visitors.length === 0 ? "personas" : "datos"));
  const selectTab = (t: Tab) => {
    setTab(t);
    // Guarda la pestaña en la URL sin navegar: al refrescar datos se queda donde está el usuario.
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };
  const [visitorOpen, setVisitorOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [dialog, setDialog] = useState<null | "cancel" | "observe">(null);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  const docFor = (kind: DocKind, owner: { visitorId?: string; vehicleId?: string }) =>
    r.documents.find(
      (d) =>
        d.docKind === kind &&
        (owner.visitorId ? d.visitorId === owner.visitorId : owner.vehicleId ? d.vehicleId === owner.vehicleId : d.ownerKind === "cargo"),
    );
  const countFor = (docs: RequestDocument[]) => ({ rej: docs.filter((d) => d.status === "rejected").length, total: docs.length });
  const personDocs = countFor(r.documents.filter((d) => d.ownerKind === "visitor"));
  const unitDocs = countFor(r.documents.filter((d) => d.ownerKind === "vehicle"));
  const cargoDocs = countFor(r.documents.filter((d) => d.ownerKind === "cargo"));
  const pendingReview = r.documents.filter((d) => d.status === "in_review").length;
  const allApproved = r.documents.length > 0 && r.documents.every((d) => d.status === "approved");
  const hasMain = r.visitors.some((v) => v.isMain);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(okMsg);
        after?.();
        router.refresh();
      } else toast.error((res as { error: string }).error);
    });

  /** Botón de validación en bloque (admin): aprueba de una vez los documentos pendientes del grupo. */
  const approveGroup = (
    docs: RequestDocument[],
    label: string,
    scope: Parameters<typeof approveAllDocumentsAction>[1],
    size: "sm" | "md" = "sm",
  ) => {
    if (!reviewable || docs.length === 0) return null;
    const pendingN = docs.filter((d) => d.status === "in_review").length;
    if (pendingN === 0) {
      const rejected = docs.some((d) => d.status === "rejected");
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ring-1 ring-inset",
            rejected ? "bg-red-50 text-red-700 ring-red-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200",
          )}
        >
          {rejected ? <XCircle className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}
          {rejected ? "Con observaciones" : "Validado"}
        </span>
      );
    }
    return (
      <Button
        size={size}
        loading={pending}
        onClick={() => run(() => approveAllDocumentsAction(r.id, scope), `${pendingN} documento(s) aprobado(s)`)}
        className="!bg-emerald-600 hover:!bg-emerald-700"
      >
        <CheckCheck className="h-4 w-4" /> {label} ({pendingN})
      </Button>
    );
  };

  /** Filas de mercadería: cada factura / guía cargada + una fila para agregar otra. */
  const cargoRows = () => {
    let n = 0;
    return CARGO_DOCS.flatMap((d) => {
      const base = { requestId: r.id, companyId: r.companyId, ownerKind: "cargo" as const, kind: d.kind, numbered: d.numbered, editable, reviewable };
      const docs = r.documents.filter((x) => x.ownerKind === "cargo" && x.docKind === d.kind);
      const rows = docs.map((doc) => <DocSlot key={doc.id} {...base} index={++n} required={d.required} doc={doc} />);
      const multi = d.kind === "factura" || d.kind === "guia_remision";
      const canAdd = docs.length === 0 || (multi && editable && docs.length < 20);
      if (canAdd)
        rows.push(
          <DocSlot
            key={`${d.kind}-nuevo-${docs.length}`}
            {...base}
            index={++n}
            required={d.required && docs.length === 0}
            label={docs.length > 0 ? `+ Agregar otra ${d.kind === "factura" ? "factura" : "guía de remisión"}` : undefined}
          />,
        );
      return rows;
    });
  };

  const remove = (what: "visitor" | "vehicle", id: string, label: string) => {
    if (!window.confirm(`¿Quitar ${label} y sus documentos de la solicitud?`)) return;
    run(() => (what === "visitor" ? removeVisitorAction(r.id, id) : removeVehicleAction(r.id, id)), "Registro eliminado");
  };

  const TABS: { id: Tab; label: string; icon: ReactNode; badge?: ReactNode }[] = [
    { id: "datos", label: "Datos", icon: <ClipboardList className="h-4 w-4" /> },
    { id: "personas", label: "Visitantes", icon: <Users className="h-4 w-4" />, badge: tabBadge(r.visitors.length, personDocs.rej) },
    { id: "unidades", label: "Vehículos", icon: <Truck className="h-4 w-4" />, badge: tabBadge(r.vehicles.length, unitDocs.rej) },
    { id: "carga", label: "Otros documentos", icon: <Package className="h-4 w-4" />, badge: tabBadge(cargoDocs.total, cargoDocs.rej) },
    { id: "resumen", label: "Resumen del proceso", icon: <History className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Estado y acciones principales */}
      <StatusPanel r={r} staff={staff} />

      {editable && r.missing.length > 0 && (
        <Alert tone="amber">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Para enviar a revisión falta:
          </p>
          <ul className="ml-5 list-disc space-y-0.5">
            {r.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Card className="overflow-hidden">
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-3 sm:px-4" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => selectTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition",
                tab === t.id ? "bg-brand-600 text-white shadow-sm" : "bg-white text-brand-700 ring-1 ring-brand-300 hover:bg-brand-50",
              )}
            >
              {t.icon}
              {t.label}
              {t.badge}
            </button>
          ))}
        </div>

        <div className="p-3 sm:p-5">
          {tab !== "datos" && tab !== "resumen" && (
            <p className="mb-3 text-[15px] font-bold text-brand-700">{editable ? "Cargar la siguiente información" : reviewable ? "Revisar la siguiente información" : "Información registrada"}</p>
          )}
          {tab === "datos" && (
            <RequestDataForm
              categories={categories}
              requestId={r.id}
              readOnly={!editable}
              initial={{
                motive: r.motive,
                category: r.category,
                cargoType: r.cargoType,
                unitType: r.unitType,
                weightKg: String(r.weightKg),
                packagesQty: String(r.packagesQty),
                palletsQty: String(r.palletsQty),
                description: r.description ?? "",
              }}
            />
          )}

          {tab === "personas" && (
            <div className="space-y-4">
              <SectionTitle
                title="Personas que ingresarán"
                hint="Se requiere al menos un conductor. Cada persona necesita DNI y SCTR vigente; el conductor además su licencia."
                action={
                  editable ? (
                    <Button size="sm" onClick={() => setVisitorOpen(true)}>
                      <UserPlus className="h-4 w-4" /> Agregar persona
                    </Button>
                  ) : (
                    approveGroup(r.documents.filter((d) => d.ownerKind === "visitor"), "Validar todos los visitantes", { ownerKind: "visitor" }, "md")
                  )
                }
              />
              {r.visitors.length === 0 ? (
                <EmptyState icon={<Users className="h-5 w-5" />} title="Aún no registra personas" description="Agregue al conductor principal y, si corresponde, a sus ayudantes." />
              ) : (
                r.visitors.map((v) => (
                  <div key={v.id} className="rounded-lg border border-slate-200">
                    <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          {v.fullName}
                          {v.isMain && (
                            <span className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand-700">
                              <Star className="h-3 w-3" /> Principal
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {VISITOR_TYPE_LABEL[v.visitorType]} · DNI <span className="font-mono">{v.dni}</span>
                          {v.phone && <> · {v.phone}</>}
                        </p>
                      </div>
                      {approveGroup(r.documents.filter((d) => d.visitorId === v.id), "Validar persona", { visitorId: v.id })}
                      {editable && (
                        <Button variant="ghost" size="sm" onClick={() => remove("visitor", v.id, v.fullName)} className="text-red-600 hover:!bg-red-50">
                          <Trash2 className="h-3.5 w-3.5" /> Quitar
                        </Button>
                      )}
                    </div>
                    <DocTable>
                      {VISITOR_DOCS(v.visitorType).map((d, i) => (
                        <DocSlot
                          key={d.kind}
                          index={i + 1}
                          requestId={r.id}
                          companyId={r.companyId}
                          ownerKind="visitor"
                          visitorId={v.id}
                          kind={d.kind}
                          required={d.required}
                          doc={docFor(d.kind, { visitorId: v.id })}
                          editable={editable}
                          reviewable={reviewable}
                        />
                      ))}
                    </DocTable>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "unidades" && (
            <div className="space-y-4">
              <SectionTitle
                title="Unidades de transporte"
                hint="Registre el vehículo (y el acoplado si aplica). Requiere tarjeta de propiedad y SOAT vigente."
                action={
                  editable ? (
                    <Button size="sm" onClick={() => setVehicleOpen(true)}>
                      <Truck className="h-4 w-4" /> Agregar unidad
                    </Button>
                  ) : (
                    approveGroup(r.documents.filter((d) => d.ownerKind === "vehicle"), "Validar todos los vehículos", { ownerKind: "vehicle" }, "md")
                  )
                }
              />
              {r.vehicles.length === 0 ? (
                <EmptyState icon={<Truck className="h-5 w-5" />} title="Aún no registra unidades" description="Agregue la placa del vehículo que realizará la entrega." />
              ) : (
                r.vehicles.map((v) => {
                  const driver = r.visitors.find((x) => x.id === v.driverId);
                  return (
                    <div key={v.id} className="rounded-lg border border-slate-200">
                      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                        <span className="rounded border-2 border-slate-800 bg-white px-2 py-0.5 font-mono text-sm font-bold tracking-wider text-slate-900">{v.plate}</span>
                        <div className="min-w-0 flex-1 text-xs text-slate-500">
                          {VEHICLE_KIND_LABEL[v.vehicleKind]}
                          {driver && <> · Conductor: {driver.fullName}</>}
                        </div>
                        {approveGroup(r.documents.filter((d) => d.vehicleId === v.id), "Validar unidad", { vehicleId: v.id })}
                        {editable && (
                          <Button variant="ghost" size="sm" onClick={() => remove("vehicle", v.id, `la placa ${v.plate}`)} className="text-red-600 hover:!bg-red-50">
                            <Trash2 className="h-3.5 w-3.5" /> Quitar
                          </Button>
                        )}
                      </div>
                      <DocTable>
                        {VEHICLE_DOCS(v.vehicleKind).map((d, i) => (
                          <DocSlot
                            key={d.kind}
                            index={i + 1}
                            requestId={r.id}
                            companyId={r.companyId}
                            ownerKind="vehicle"
                            vehicleId={v.id}
                            kind={d.kind}
                            required={d.required}
                            doc={docFor(d.kind, { vehicleId: v.id })}
                            editable={editable}
                            reviewable={reviewable}
                          />
                        ))}
                      </DocTable>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "carga" && (
            <div className="space-y-3">
              <SectionTitle
                title="Documentos de la mercadería"
                hint="Factura y guía de remisión son obligatorias. Si la entrega tiene varias, cargue cada una por separado con su número."
                action={approveGroup(r.documents.filter((d) => d.ownerKind === "cargo"), "Validar mercadería", { ownerKind: "cargo" }, "md")}
              />
              <DocTable>{cargoRows()}</DocTable>
            </div>
          )}

          {tab === "resumen" && <Summary r={r} />}
        </div>
      </Card>

      {/* Barra de acciones */}
      {(editable || reviewable || (!staff && ["in_review", "approved"].includes(r.status))) && (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-slate-200 bg-white/95 px-4 py-3 shadow-[var(--shadow-pop)] backdrop-blur">
          {reviewable && (
            <p className="mr-auto text-[13px] text-slate-600">
              {pendingReview > 0 ? (
                <>
                  <b>{pendingReview}</b> documento(s) por revisar
                </>
              ) : allApproved ? (
                <span className="font-medium text-emerald-700">Todos los documentos están aprobados</span>
              ) : (
                <span className="font-medium text-red-700">Hay documentos rechazados: observe la solicitud</span>
              )}
            </p>
          )}
          {!staff && (
            <Button variant="ghost" className="text-red-600" onClick={() => setDialog("cancel")} disabled={pending}>
              <XCircle className="h-4 w-4" /> Cancelar solicitud
            </Button>
          )}
          {editable && (
            <Button
              onClick={() => run(() => submitRequestAction(r.id), "Solicitud enviada. Le notificaremos el resultado de la revisión.")}
              loading={pending}
              disabled={r.missing.length > 0}
              title={r.missing.length ? "Complete los requisitos pendientes" : undefined}
            >
              <Send className="h-4 w-4" /> {r.status === "observed" ? "Reenviar a revisión" : "Enviar a revisión"}
            </Button>
          )}
          {reviewable && (
            <>
              {pendingReview > 0 && (
                <Button variant="outline" onClick={() => run(() => approveAllDocumentsAction(r.id), "Documentos aprobados")} loading={pending}>
                  <CheckCheck className="h-4 w-4" /> Aprobar todos los documentos
                </Button>
              )}
              <Button variant="outline" className="text-red-700" onClick={() => setDialog("observe")} disabled={pending}>
                <AlertTriangle className="h-4 w-4" /> Observar
              </Button>
              <Button
                onClick={() => run(() => finalizeReviewAction(r.id, true), "Solicitud aprobada. Se notificó al proveedor.")}
                loading={pending}
                disabled={!allApproved}
                className="!bg-emerald-600 hover:!bg-emerald-700"
              >
                <Check className="h-4 w-4" /> Aprobar solicitud
              </Button>
            </>
          )}
        </div>
      )}

      <VisitorModal requestId={r.id} open={visitorOpen} onClose={() => setVisitorOpen(false)} defaultType={hasMain ? "helper" : "driver"} hasMain={hasMain} />
      <VehicleModal
        requestId={r.id}
        open={vehicleOpen}
        onClose={() => setVehicleOpen(false)}
        drivers={r.visitors
          .filter((v) => v.visitorType === "driver")
          .sort((a, b) => Number(b.isMain) - Number(a.isMain))
          .map((v) => ({ id: v.id, fullName: v.fullName, busy: r.vehicles.some((x) => x.driverId === v.id) }))}
      />

      <Modal
        open={!!dialog}
        onClose={() => setDialog(null)}
        size="sm"
        title={dialog === "cancel" ? "Cancelar solicitud" : "Observar solicitud"}
        subtitle={dialog === "cancel" ? "Esta acción no se puede deshacer." : "El proveedor recibirá la observación y podrá corregir y reenviar."}
        footer={
          <>
            <Button variant="outline" onClick={() => setDialog(null)}>
              Volver
            </Button>
            <Button
              variant="danger"
              loading={pending}
              disabled={text.trim().length < 5}
              onClick={() =>
                run(
                  () => (dialog === "cancel" ? cancelRequestAction(r.id, text) : finalizeReviewAction(r.id, false, text)),
                  dialog === "cancel" ? "Solicitud cancelada" : "Solicitud observada. Se notificó al proveedor.",
                  () => {
                    setDialog(null);
                    setText("");
                  },
                )
              }
            >
              {dialog === "cancel" ? "Cancelar solicitud" : "Enviar observación"}
            </Button>
          </>
        }
      >
        <Field label={dialog === "cancel" ? "Motivo de la cancelación" : "Observación para el proveedor"} required hint="Mínimo 5 caracteres.">
          <Textarea autoFocus value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}

function tabBadge(n: number, rejected: number) {
  if (rejected > 0) return <span className="rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{rejected}</span>;
  if (n > 0) return <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">{n}</span>;
  return null;
}

function SectionTitle({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {hint && <p className="mt-0.5 max-w-2xl text-xs text-slate-500">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ Estado */

function StatusPanel({ r, staff }: { r: RequestDetail; staff: boolean }) {
  const meta = REQUEST_STATUS_META[r.status];
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-brand-100 bg-gradient-to-b from-brand-50 to-white px-3 pb-5 pt-4 sm:px-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex max-w-full items-center gap-2 truncate rounded-full bg-brand-600 px-3.5 py-1.5 text-[12.5px] font-bold uppercase text-white shadow-sm">
            <Building2 className="h-4 w-4 shrink-0" /> <span className="truncate">{r.companyName}</span>
          </span>
          <Badge tone={meta.tone} className="!text-[13px]">
            {meta.label}
          </Badge>
        </div>
        <RequestStepper status={r.status} />
      </div>
      <div className="px-5 py-4">
        {r.status === "observed" && r.observation && (
          <Alert tone="red" className="mb-3">
            <b>Observación de Vega:</b> {r.observation}
          </Alert>
        )}
        {r.status === "approved" && !staff ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CalendarCheck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">¡Documentación aprobada!</p>
                <p className="text-[13px] text-slate-500">Elija en la agenda el día, la hora y el andén para su entrega.</p>
              </div>
            </div>
            <Link
              href={`/agenda?solicitud=${r.id}`}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-semibold text-white shadow-[var(--shadow-xs)] hover:bg-brand-700"
            >
              <CalendarPlus className="h-4 w-4" /> Elegir cupo en la agenda
            </Link>
          </div>
        ) : r.status === "scheduled" && r.appointmentCode ? (
          <div className="flex flex-wrap items-center gap-6">
            <AppointmentQr code={r.appointmentCode} size={160} subtitle={r.companyName} />
            <div className="min-w-0 flex-1 space-y-2 text-[13px] text-slate-600">
              <p className="text-sm font-semibold text-slate-900">Cita programada</p>
              <p>Presente este código QR (impreso o en el celular) en la portería de Vega junto con el DNI del conductor.</p>
              {r.appointmentId && (
                <Link href={`/citas/${r.appointmentId}`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline">
                  <FileText className="h-4 w-4" /> Ver detalle de la cita {r.appointmentCode}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-slate-600">{staff && r.status === "in_review" ? "Revise cada documento y apruebe u observe la solicitud." : meta.hint}</p>
        )}
      </div>
    </Card>
  );
}

/** Encabezado y contenedor de la tabla de documentos (estilo planilla). */
function DocTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <div className="hidden grid-cols-[36px_minmax(0,2.4fr)_80px_130px_120px_80px_auto] gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 md:grid">
        <span>N°</span>
        <span>Tipo de documento</span>
        <span className="text-center">Cargado</span>
        <span>Fecha y hora</span>
        <span>Estado</span>
        <span className="text-center">¿Requerido?</span>
        <span className="w-[104px] text-right">Acciones</span>
      </div>
      {children}
    </div>
  );
}

const DOC_OWNER_LABEL = { visitor: "Visitante", vehicle: "Vehículo", cargo: "Carga" } as const;

/** Resumen del proceso documental: avance, detalle por documento e historial. */
function Summary({ r }: { r: RequestDetail }) {
  const total = r.documents.length;
  const approved = r.documents.filter((d) => d.status === "approved").length;
  const rejected = r.documents.filter((d) => d.status === "rejected").length;
  const inReview = total - approved - rejected;
  const pct = total ? Math.round((approved / total) * 100) : 0;
  const ownerName = (d: RequestDocument) =>
    d.visitorId ? (r.visitors.find((v) => v.id === d.visitorId)?.fullName ?? "—") : d.vehicleId ? (r.vehicles.find((v) => v.id === d.vehicleId)?.plate ?? "—") : "Mercadería";
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Documentos", total, "text-slate-900"],
          ["Aprobados", approved, "text-emerald-700"],
          ["En revisión", inReview, "text-amber-700"],
          ["Rechazados", rejected, "text-red-700"],
        ].map(([l, n, c]) => (
          <div key={l as string} className="rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">{l}</p>
            <p className={cn("text-2xl font-bold tabular-nums", c as string)}>{n}</p>
          </div>
        ))}
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-xs font-semibold text-slate-600">
          <span>Avance de la validación</span>
          <span>{pct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {total > 0 && (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <ResponsiveTable minWidth={560}>
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Titular</th>
                <th className="px-3 py-2">Documento</th>
                <th className="px-3 py-2">Fecha y hora</th>
                <th className="px-3 py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {r.documents.map((d) => (
                <tr key={d.id}>
                  <td className="px-3 py-2">
                    <span className="text-[11px] font-semibold uppercase text-slate-400">{DOC_OWNER_LABEL[d.ownerKind]}</span>
                    <p className="font-medium text-slate-800">{ownerName(d)}</p>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{DOC_LABEL[d.docKind]}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">{formatDateTime(d.uploadedAt)}</td>
                  <td className="px-3 py-2">
                    <Badge tone={DOC_STATUS_META[d.status].tone}>{DOC_STATUS_META[d.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}
      <div>
        <p className="mb-3 text-sm font-bold text-slate-900">Historial</p>
        <Timeline r={r} />
      </div>
    </div>
  );
}

function Timeline({ r }: { r: RequestDetail }) {
  const items = [{ id: -1, action: "Solicitud registrada", note: null as string | null, createdAt: r.createdAt, actorName: null as string | null }, ...r.events];
  return (
    <ol className="relative ml-2 space-y-5 border-l-2 border-slate-200 pl-6">
      {items.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full bg-brand-600 ring-4 ring-white" />
          <p className="text-[13px] font-semibold text-slate-900">{e.action}</p>
          <p className="text-xs text-slate-500">
            {formatDateTime(e.createdAt)}
            {e.actorName && <> · {e.actorName}</>}
          </p>
          {e.note && <p className="mt-1 rounded bg-slate-50 px-2.5 py-1.5 text-[13px] text-slate-700">{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

