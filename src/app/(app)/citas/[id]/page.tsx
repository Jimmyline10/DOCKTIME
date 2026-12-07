import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Download,
  FileText,
  History,
  Package,
  Truck,
  Users,
  Zap,
} from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { DOCUMENT_TYPE_LABEL, STATUS_META } from "@/modules/appointments/domain/appointment";
import { AppointmentActions } from "@/modules/appointments/presentation/components/appointment-actions";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { formatDateTime, formatLongDate, formatTime } from "@/shared/lib/dates";
import { formatBytes } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Card, CardHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Detalle de cita" };

function Info({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <p className="label-caps !text-[10px]">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-slate-100 ${mono ? "font-mono tracking-wider" : "uppercase"}`}>{value || "—"}</p>
    </div>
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/citas" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 hover:text-slate-200">
            <ArrowLeft className="h-3.5 w-3.5" /> Volver a citas
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-black tracking-wide text-white">{a.code}</h1>
            <StatusBadge status={a.status} />
          </div>
          <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">
            {formatLongDate(a.slotDate)} · {formatTime(a.startTime)} – {formatTime(a.endTime)} · {a.dockName}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader icon={<CalendarDays className="h-4 w-4" />} title="Programación" />
            <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <Info label="Fecha" value={formatLongDate(a.slotDate)} />
              <Info label="Horario" value={`${formatTime(a.startTime)} – ${formatTime(a.endTime)}`} />
              <Info label="Espacio" value={a.dockName} />
              <Info label="Registrada" value={formatDateTime(a.createdAt)} />
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader icon={<Truck className="h-4 w-4" />} title="Transporte" />
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <Info label="Placa" value={a.vehiclePlate} mono />
                <Info label="DNI / Licencia" value={a.driverDocument} mono />
                <div className="sm:col-span-2">
                  <Info label="Conductor" value={a.driverName} />
                </div>
              </div>
            </Card>
            <Card>
              <CardHeader icon={<Package className="h-4 w-4" />} title="Carga" />
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <Info label="Pallets aprox." value={a.palletsQty} />
                <Info label="Categoría" value={a.category} />
                <div className="sm:col-span-2">
                  <p className="label-caps !text-[10px]">Observación</p>
                  <p className="mt-1 text-sm text-slate-300">{a.notes || "—"}</p>
                </div>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader icon={<Users className="h-4 w-4" />} title="Personal de descarga" subtitle={`${a.helpers.length} estibador(es)`} />
            {a.helpers.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Sin estibadores registrados.</p>
            ) : (
              <ul className="divide-y divide-ink-700/70">
                {a.helpers.map((h, i) => (
                  <li key={h.id} className="flex items-center gap-4 px-5 py-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink-750 text-xs font-bold text-slate-400 ring-1 ring-ink-600">{i + 1}</span>
                    <span className="flex-1 text-sm font-semibold uppercase text-slate-100">{h.fullName}</span>
                    <span className="font-mono text-xs text-slate-400">{h.document ?? ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={<FileText className="h-4 w-4" />} title="Documentos" subtitle="Facturas y guías de remisión adjuntas" />
            {a.documents.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Sin documentos adjuntos.</p>
            ) : (
              <ul className="divide-y divide-ink-700/70">
                {a.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10 text-red-300 ring-1 ring-red-500/30">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-100">
                        <span className="mr-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{DOCUMENT_TYPE_LABEL[d.docType]}</span>
                        <span className="font-mono">{d.docNumber}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {d.fileName} {d.fileSize ? `· ${formatBytes(d.fileSize)}` : ""}
                      </p>
                    </div>
                    <a
                      href={`/api/documentos/${d.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-200 transition hover:border-accent-400 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Descargar
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader icon={<Building2 className="h-4 w-4" />} title="Proveedor" />
            <div className="space-y-4 p-5">
              <Info label="Razón social" value={a.companyName} />
              <Info label="RUC" value={a.companyRuc} mono />
              <Info label="Registrado por" value={a.createdByName} />
            </div>
          </Card>

          <Card>
            <CardHeader icon={<Zap className="h-4 w-4" />} title="Acciones" />
            <div className="p-5">
              <AppointmentActions appointmentId={a.id} status={a.status} mode={staff ? "staff" : "supplier"} canCancel={canCancel} />
              {!staff && a.status === "scheduled" && !canCancel && (
                <p className="mt-3 text-xs text-slate-500">
                  Las cancelaciones se permiten hasta {settings.cancelHoursAhead} h antes de la cita.
                </p>
              )}
              {a.cancelReason && (
                <p className="mt-4 rounded-lg bg-ink-800 p-3 text-xs text-slate-400 ring-1 ring-ink-600">
                  <span className="font-semibold uppercase text-slate-300">Motivo: </span>
                  {a.cancelReason}
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<History className="h-4 w-4" />} title="Trazabilidad" />
            <ol className="relative space-y-5 p-5">
              {a.history.map((h, i) => (
                <li key={h.id} className="relative pl-7">
                  {i < a.history.length - 1 && <span className="absolute left-[7px] top-5 h-[calc(100%+4px)] w-px bg-ink-600" />}
                  <span className="absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-2 border-ink-850 bg-brand-500 ring-2 ring-brand-500/30" />
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-100">{STATUS_META[h.toStatus].label}</p>
                  <p className="text-[11px] text-slate-500">
                    {formatDateTime(h.createdAt)} {h.changedByName ? `· ${h.changedByName}` : ""}
                  </p>
                  {h.note && <p className="mt-1 text-xs text-slate-400">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
