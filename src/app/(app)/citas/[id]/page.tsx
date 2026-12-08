import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { APPOINTMENT_STATUSES, DOCUMENT_TYPE_LABEL, STATUS_META, type AppointmentStatus } from "@/modules/appointments/domain/appointment";
import { AppointmentActions } from "@/modules/appointments/presentation/components/appointment-actions";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { AppointmentQr } from "@/modules/requests/ui/qr-code";
import { formatDateTime, formatLongDate, formatTime } from "@/shared/lib/dates";
import { capitalize, cn, formatBytes } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Card, CardHeader, DataItem, DOTS } from "@/shared/ui/primitives";
import { ResponsiveTable } from "@/shared/ui/responsive-table";

export const metadata: Metadata = { title: "Detalle de cita" };

/** Flujo principal de la recepción, para mostrar el avance de la cita. */
const FLOW: AppointmentStatus[] = ["scheduled", "arrived", "unloading", "completed"];

function ProgressSteps({ status }: { status: AppointmentStatus }) {
  const terminal = status === "cancelled" || status === "no_show";
  const current = FLOW.indexOf(status);
  return (
    <ol className="flex flex-wrap items-center gap-y-2 border-t border-slate-200 px-5 py-3.5">
      {FLOW.map((s, i) => {
        const done = !terminal && i <= current;
        return (
          <li key={s} className="flex items-center">
            {i > 0 && <span className={cn("mx-3 h-px w-8 sm:w-14", done ? "bg-brand-500" : "bg-slate-200")} />}
            <span className="flex items-center gap-2 text-[13px]">
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                  done ? "bg-brand-600 text-white" : "border border-slate-300 bg-white text-slate-400",
                )}
              >
                {i + 1}
              </span>
              <span className={cn(done ? "font-medium text-slate-900" : "text-slate-500")}>{STATUS_META[s].label}</span>
            </span>
          </li>
        );
      })}
      {terminal && (
        <li className="ml-auto text-[13px] text-slate-500">
          Flujo interrumpido: <span className="font-medium text-slate-900">{STATUS_META[status].label}</span>
        </li>
      )}
    </ol>
  );
}

export default async function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireActiveUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { appointments, catalog } = await getContainer();
  const [a, settings] = await Promise.all([appointments.getDetail(id), catalog.settings()]);
  if (!a) notFound();

  const staff = isStaff(user);
  const startsAt = new Date(`${a.slotDate}T${a.startTime.slice(0, 5)}:00-05:00`).getTime();
  const canCancel = a.status === "scheduled" && startsAt - Date.now() > settings.cancelHoursAhead * 3_600_000;

  return (
    <>
      <Link href="/citas" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Volver al registro de citas
      </Link>

      <Card className="mb-5">
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Cita de recepción</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-slate-900">{a.code}</h1>
              <StatusBadge status={a.status} />
            </div>
            <p className="mt-1 text-[13px] text-slate-500">
              {capitalize(formatLongDate(a.slotDate))} · {formatTime(a.startTime)} – {formatTime(a.endTime)} · {a.dockName}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-right sm:grid-cols-3">
            <DataItem label="Proveedor" value={<span className="block max-w-[220px] truncate">{a.companyName}</span>} />
            <DataItem label="Placa" value={a.vehiclePlate} mono />
            <DataItem label="Pallets" value={a.palletsQty} className="hidden sm:block" />
          </dl>
        </div>
        <ProgressSteps status={a.status} />
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Programación" />
            <dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <DataItem label="Fecha" value={capitalize(formatLongDate(a.slotDate))} />
              <DataItem label="Horario" value={`${formatTime(a.startTime)} – ${formatTime(a.endTime)}`} />
              <DataItem label="Andén / espacio" value={a.dockName} />
              <DataItem label="Fecha de registro" value={formatDateTime(a.createdAt)} />
            </dl>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Transporte" />
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <DataItem label="Placa del vehículo" value={a.vehiclePlate} mono />
                <DataItem label="DNI del conductor" value={a.driverDocument} mono />
                <DataItem label="Licencia de conducir" value={a.driverLicense} mono />
                <DataItem label="Conductor" value={a.driverName} className="sm:col-span-2" />
              </dl>
            </Card>
            <Card>
              <CardHeader title="Carga" />
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <DataItem label="Pallets aproximados" value={a.palletsQty} />
                <DataItem label="Categoría" value={a.category} />
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Observación</dt>
                  <dd className="mt-1 text-[13px] text-slate-700">{a.notes || <span className="text-slate-400">—</span>}</dd>
                </div>
              </dl>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader title="Personal de descarga" subtitle={`${a.helpers.length} estibador(es)`} />
            {a.helpers.length === 0 ? (
              <p className="px-5 py-4 text-[13px] text-slate-500">Sin estibadores registrados.</p>
            ) : (
              <ResponsiveTable minWidth={0}>
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-500">
                    <th className="w-12 border-b border-slate-200 px-5 py-2">N°</th>
                    <th className="border-b border-slate-200 px-5 py-2">Nombre completo</th>
                    <th className="border-b border-slate-200 px-5 py-2">Documento</th>
                  </tr>
                </thead>
                <tbody>
                  {a.helpers.map((h, i) => (
                    <tr key={h.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-5 py-2.5 tabular-nums text-slate-500">{i + 1}</td>
                      <td className="px-5 py-2.5 font-medium text-slate-900">{h.fullName}</td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-600">{h.document ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </ResponsiveTable>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Documentos adjuntos" subtitle="Facturas y guías de remisión" />
            {a.documents.length === 0 ? (
              <p className="px-5 py-4 text-[13px] text-slate-500">Sin documentos adjuntos.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {a.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-slate-900">
                        <span className="mr-2 text-slate-500">{DOCUMENT_TYPE_LABEL[d.docType]}</span>
                        <span className="font-mono font-semibold">{d.docNumber}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {d.fileName} {d.fileSize ? `· ${formatBytes(d.fileSize)}` : ""}
                      </p>
                    </div>
                    <a
                      href={`/api/documentos/${d.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-[13px] font-medium text-slate-700 shadow-[var(--shadow-xs)] transition hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Descargar
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {(a.status === "scheduled" || a.status === "arrived") && (
            <Card>
              <CardHeader title="Pase de ingreso" subtitle="Presentar en portería" />
              <div className="p-5">
                <AppointmentQr code={a.code} size={180} subtitle={`${formatTime(a.startTime)} · ${a.dockName}`} />
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title="Acciones" subtitle={staff ? "Actualice el estado de la recepción" : undefined} />
            <div className="p-5">
              <AppointmentActions appointmentId={a.id} status={a.status} mode={staff ? "staff" : "supplier"} canCancel={canCancel} />
              {!staff && a.status === "scheduled" && !canCancel && (
                <p className="mt-3 text-xs text-slate-500">Las cancelaciones se permiten hasta {settings.cancelHoursAhead} h antes de la cita.</p>
              )}
              {a.cancelReason && (
                <p className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-[13px] text-slate-600">
                  <span className="font-medium text-slate-900">Motivo: </span>
                  {a.cancelReason}
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Proveedor" />
            <dl className="space-y-4 p-5">
              <DataItem label="Razón social" value={a.companyName} />
              <DataItem label="RUC" value={a.companyRuc} mono />
              <DataItem label="Registrado por" value={a.createdByName} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Trazabilidad" subtitle="Historial de cambios de estado" />
            <ol className="p-5">
              {a.history.map((h, i) => {
                const tone = APPOINTMENT_STATUSES.includes(h.toStatus) ? STATUS_META[h.toStatus].tone : "slate";
                return (
                  <li key={h.id} className="relative pb-5 pl-6 last:pb-0">
                    {i < a.history.length - 1 && <span className="absolute left-[4.5px] top-3 h-full w-px bg-slate-200" />}
                    <span className={cn("absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white", DOTS[tone])} />
                    <p className="text-[13px] font-medium text-slate-900">{STATUS_META[h.toStatus].label}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(h.createdAt)} {h.changedByName ? `· ${h.changedByName}` : ""}
                    </p>
                    {h.note && <p className="mt-1 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{h.note}</p>}
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
