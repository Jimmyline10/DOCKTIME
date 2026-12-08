"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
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
import { Alert, Badge, Card, EmptyState } from "@/shared/ui/primitives";
import {
  CARGO_DOCS,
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

function stepOf(s: RequestStatus): number {
  if (s === "draft" || s === "observed") return 1;
  if (s === "in_review") return 2;
  if (s === "approved") return 3;
  if (s === "scheduled") return 4;
  return 0;
}

export function RequestStepper({ status }: { status: RequestStatus }) {
  const current = stepOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-y-2">
      {STEPS.map((label, i) => {
        const done = current > i || status === "scheduled";
        const active = current === i;
        return (
          <li key={label} className="flex items-center">
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ring-2",
                done ? "bg-brand-600 text-white ring-brand-600" : active ? "bg-white text-brand-700 ring-brand-600" : "bg-white text-slate-400 ring-slate-200",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={cn("ml-2 text-[13px] font-medium", done || active ? "text-slate-900" : "text-slate-400")}>{label}</span>
            {i < STEPS.length - 1 && <span className={cn("mx-3 h-0.5 w-8 rounded sm:w-14", done ? "bg-brand-600" : "bg-slate-200")} />}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ Workspace */

type Tab = "datos" | "personas" | "unidades" | "carga" | "historial";

export function RequestWorkspace({ request: r, staff, categories }: { request: RequestDetail; staff: boolean; categories: string[] }) {
  const router = useRouter();
  const editable = !staff && (r.status === "draft" || r.status === "observed");
  const reviewable = staff && r.status === "in_review";
  const [tab, setTab] = useState<Tab>(editable && r.visitors.length === 0 ? "personas" : "datos");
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

  const remove = (what: "visitor" | "vehicle", id: string, label: string) => {
    if (!window.confirm(`¿Quitar ${label} y sus documentos de la solicitud?`)) return;
    run(() => (what === "visitor" ? removeVisitorAction(r.id, id) : removeVehicleAction(r.id, id)), "Registro eliminado");
  };

  const TABS: { id: Tab; label: string; icon: ReactNode; badge?: ReactNode }[] = [
    { id: "datos", label: "Datos de la entrega", icon: <ClipboardList className="h-4 w-4" /> },
    { id: "personas", label: "Conductor y ayudantes", icon: <Users className="h-4 w-4" />, badge: tabBadge(r.visitors.length, personDocs.rej) },
    { id: "unidades", label: "Unidades", icon: <Truck className="h-4 w-4" />, badge: tabBadge(r.vehicles.length, unitDocs.rej) },
    { id: "carga", label: "Documentos de carga", icon: <Package className="h-4 w-4" />, badge: tabBadge(cargoDocs.total, cargoDocs.rej) },
    { id: "historial", label: "Historial", icon: <History className="h-4 w-4" /> },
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
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-[13px] font-medium transition-colors",
                tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              {t.icon}
              {t.label}
              {t.badge}
            </button>
          ))}
        </div>

        <div className="p-5">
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
                purchaseOrder: r.purchaseOrder,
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
                  editable && (
                    <Button size="sm" onClick={() => setVisitorOpen(true)}>
                      <UserPlus className="h-4 w-4" /> Agregar persona
                    </Button>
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
                      {editable && (
                        <Button variant="ghost" size="sm" onClick={() => remove("visitor", v.id, v.fullName)} className="text-red-600 hover:!bg-red-50">
                          <Trash2 className="h-3.5 w-3.5" /> Quitar
                        </Button>
                      )}
                    </div>
                    <div className="space-y-2 p-3">
                      {VISITOR_DOCS(v.visitorType).map((d) => (
                        <DocSlot
                          key={d.kind}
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
                    </div>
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
                  editable && (
                    <Button size="sm" onClick={() => setVehicleOpen(true)}>
                      <Truck className="h-4 w-4" /> Agregar unidad
                    </Button>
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
                        {editable && (
                          <Button variant="ghost" size="sm" onClick={() => remove("vehicle", v.id, `la placa ${v.plate}`)} className="text-red-600 hover:!bg-red-50">
                            <Trash2 className="h-3.5 w-3.5" /> Quitar
                          </Button>
                        )}
                      </div>
                      <div className="space-y-2 p-3">
                        {VEHICLE_DOCS(v.vehicleKind).map((d) => (
                          <DocSlot
                            key={d.kind}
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
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "carga" && (
            <div className="space-y-3">
              <SectionTitle title="Documentos de la mercadería" hint="Orden de compra y guía de remisión son obligatorias. Ingrese el número al cargar cada documento." />
              {CARGO_DOCS.map((d) => (
                <DocSlot
                  key={d.kind}
                  requestId={r.id}
                  companyId={r.companyId}
                  ownerKind="cargo"
                  kind={d.kind}
                  required={d.required}
                  numbered={d.numbered}
                  doc={docFor(d.kind, {})}
                  editable={editable}
                  reviewable={reviewable}
                />
              ))}
            </div>
          )}

          {tab === "historial" && <Timeline r={r} />}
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
        drivers={r.visitors.filter((v) => v.visitorType === "driver").map((v) => ({ id: v.id, fullName: v.fullName }))}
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <RequestStepper status={r.status} />
        <Badge tone={meta.tone} className="!text-[13px]">
          {meta.label}
        </Badge>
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

