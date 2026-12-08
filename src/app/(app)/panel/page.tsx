import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  FilterX,
  Search,
  FilePlus2,
  Hourglass,
  PackageOpen,
  QrCode,
  TriangleAlert,
  Truck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { APPOINTMENT_STATUSES, STATUS_META, type Appointment, type AppointmentStatus } from "@/modules/appointments/domain/appointment";
import { computeStats, type AppointmentStats } from "@/modules/appointments/domain/stats";
import { occupancyRate } from "@/modules/appointments/domain/availability";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { REQUEST_STATUSES, REQUEST_STATUS_META, type RequestStatus } from "@/modules/requests/domain/catalog";
import { listRequests, type RequestSummary } from "@/modules/requests/server/queries";
import { addDays, formatDateTime, formatLongDate, formatShortDate, formatTime, startOfWeek, todayISO } from "@/shared/lib/dates";
import { capitalize, cn } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Input, Select } from "@/shared/ui/form";
import { MiniCalendar } from "@/shared/ui/mini-calendar";
import { ScanQrButton } from "@/shared/ui/qr-scanner";
import { Badge, Card, CardHeader, DOTS, EmptyState, PageHeader, StatCard, Table, Td, Th } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Panel principal" };

function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-600 hover:text-brand-700">
      {children} <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

/** Distribución de citas por estado con barras proporcionales. */
function StatusBreakdown({ stats }: { stats: AppointmentStats }) {
  const total = APPOINTMENT_STATUSES.reduce((n, s) => n + stats.byStatus[s], 0);
  return (
    <ul className="space-y-3.5 p-5">
      {APPOINTMENT_STATUSES.map((s) => {
        const count = stats.byStatus[s];
        const pct = total ? Math.round((count / total) * 100) : 0;
        const tone = STATUS_META[s].tone;
        return (
          <li key={s}>
            <div className="mb-1.5 flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-slate-700">
                <span className={cn("h-2 w-2 rounded-full", DOTS[tone])} />
                {STATUS_META[s].label}
              </span>
              <span className="tabular-nums text-slate-500">
                <span className="font-medium text-slate-900">{count}</span> · {pct}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className={cn("h-full rounded-full", DOTS[tone])} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Plate({ value }: { value: string }) {
  return <span className="whitespace-nowrap rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800">{value}</span>;
}

function UpcomingTable({ items, showDate, showCompany }: { items: Appointment[]; showDate: boolean; showCompany: boolean }) {
  return (
    <Table>
      <thead>
        <tr>
          {showDate && <Th>Fecha</Th>}
          <Th>Horario</Th>
          {showCompany && <Th>Proveedor</Th>}
          <Th>Código</Th>
          <Th>Andén</Th>
          <Th>Placa</Th>
          <Th className="text-right">Pallets</Th>
          <Th>Estado</Th>
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id} className="group transition-colors hover:bg-slate-50">
            {showDate && <Td className="whitespace-nowrap tabular-nums">{formatShortDate(a.slotDate)}</Td>}
            <Td className="whitespace-nowrap font-medium tabular-nums text-slate-900">
              {formatTime(a.startTime)} <span className="font-normal text-slate-400">– {formatTime(a.endTime)}</span>
            </Td>
            {showCompany && (
              <Td>
                <p className="max-w-[240px] truncate font-medium text-slate-900">{a.companyName}</p>
              </Td>
            )}
            <Td>
              <Link href={`/citas/${a.id}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand-600 hover:underline">
                {a.code}
              </Link>
            </Td>
            <Td className="whitespace-nowrap">{a.dockName}</Td>
            <Td>
              <Plate value={a.vehiclePlate} />
            </Td>
            <Td className="text-right tabular-nums">{a.palletsQty ?? "—"}</Td>
            <Td>
              <StatusBadge status={a.status} />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/* ------------------------------------------------------------------ utilidades */

function monthParam(v: string | undefined, today: string) {
  return v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : today.slice(0, 7);
}
function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function marksOf(items: Appointment[]) {
  const out: Record<string, number> = {};
  for (const a of items) if (a.status !== "cancelled") out[a.slotDate] = (out[a.slotDate] ?? 0) + 1;
  return out;
}
const safeRequests = () => listRequests().catch(() => [] as RequestSummary[]);

/* ------------------------------------------------------------------ pasos del proceso (proveedor) */

const STEPS: { title: string; text: string; status: RequestStatus[]; icon: LucideIcon }[] = [
  { title: "Registre su solicitud", text: "Datos de la entrega y orden de compra", status: ["draft"], icon: FilePlus2 },
  { title: "Adjunte documentos", text: "Conductor, unidad y carga", status: ["observed"], icon: FileCheck2 },
  { title: "Revisión de Vega", text: "Validación documentaria", status: ["in_review"], icon: Hourglass },
  { title: "Elija cupo y obtenga su QR", text: "Preséntelo en portería", status: ["approved", "scheduled"], icon: QrCode },
];

function ProcessSteps({ requests }: { requests: RequestSummary[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {STEPS.map((s, i) => {
        const n = requests.filter((r) => s.status.includes(r.status)).length;
        const Icon = s.icon;
        return (
          <li key={s.title} className={cn("relative flex items-center gap-3 rounded-xl border px-4 py-3", n ? "border-brand-200 bg-brand-50/70" : "border-slate-200 bg-white")}>
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold", n ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500")}>
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
                <Icon className="h-3.5 w-3.5 text-brand-600" /> {s.title}
              </p>
              <p className="truncate text-xs text-slate-500">{s.text}</p>
            </div>
            {n > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{n}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function AppointmentTiles({ items }: { items: Appointment[] }) {
  if (!items.length)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-[13px] text-slate-500">
        <CalendarDays className="h-5 w-5 text-slate-400" /> No tiene citas programadas. Cuando Vega apruebe una solicitud podrá elegir su cupo.
      </div>
    );
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
      {items.map((a) => (
        <Link
          key={a.id}
          href={`/citas/${a.id}`}
          className="flex w-40 shrink-0 flex-col items-center rounded-xl border border-slate-200 bg-white px-3 py-3 text-center shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-brand-300"
        >
          <span className="text-[11px] font-semibold text-slate-500">{formatShortDate(a.slotDate)}</span>
          <span className="text-[15px] font-bold tabular-nums text-brand-700">{formatTime(a.startTime)}</span>
          <QrCode className="my-2 h-9 w-9 text-slate-700" />
          <span className="text-[11px] font-bold uppercase text-slate-800">{a.dockName}</span>
          <span className="mt-0.5 font-mono text-[10.5px] text-slate-500">{a.code}</span>
          <span className="mt-1.5">
            <StatusBadge status={a.status} />
          </span>
        </Link>
      ))}
    </div>
  );
}

function RequestsTable({ items }: { items: RequestSummary[] }) {
  if (!items.length) return <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="Sin registros" description="No hay elementos en esta vista." />;
  return (
    <Table>
      <thead>
        <tr>
          <Th>Solicitud</Th>
          <Th>Orden de compra</Th>
          <Th>Motivo</Th>
          <Th>Documentos</Th>
          <Th>Estado</Th>
          <Th>Actualizado</Th>
        </tr>
      </thead>
      <tbody>
        {items.map((r) => (
          <tr key={r.id} className="hover:bg-slate-50">
            <Td>
              <Link href={`/solicitudes/${r.id}`} className="font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                {r.code}
              </Link>
            </Td>
            <Td className="font-mono">{r.purchaseOrder}</Td>
            <Td>{r.motive}</Td>
            <Td className="text-xs">
              {r.docs.total} cargado(s){r.docs.rejected > 0 && <span className="ml-1 font-semibold text-red-700">· {r.docs.rejected} rechazado(s)</span>}
            </Td>
            <Td>
              <Badge tone={REQUEST_STATUS_META[r.status].tone}>{REQUEST_STATUS_META[r.status].label}</Badge>
            </Td>
            <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(r.submittedAt ?? r.createdAt)}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

/** Tabla de citas del proveedor (estilo portal de citas). */
function SupplierAppointmentsTable({ items }: { items: Appointment[] }) {
  if (!items.length) return <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Sin citas" description="No hay citas que coincidan con la búsqueda." />;
  return (
    <Table>
      <thead>
        <tr>
          <Th>N° cita</Th>
          <Th>Fecha</Th>
          <Th>Hora inicio</Th>
          <Th>Hora fin</Th>
          <Th>Estado</Th>
          <Th>Visitante principal</Th>
          <Th>Andén</Th>
          <Th>Categoría</Th>
          <Th>Placa</Th>
          <Th className="text-center">Documentación</Th>
          <Th className="text-center">QR</Th>
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id} className="hover:bg-slate-50">
            <Td>
              <Link href={`/citas/${a.id}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand-600 hover:underline">
                {a.code}
              </Link>
            </Td>
            <Td className="whitespace-nowrap tabular-nums">{formatShortDate(a.slotDate)}</Td>
            <Td className="tabular-nums">{formatTime(a.startTime)}</Td>
            <Td className="tabular-nums">{formatTime(a.endTime)}</Td>
            <Td>
              <StatusBadge status={a.status} />
            </Td>
            <Td className="max-w-[200px] truncate">{a.driverName}</Td>
            <Td className="whitespace-nowrap">{a.dockName}</Td>
            <Td>{a.category ?? "—"}</Td>
            <Td>
              <Plate value={a.vehiclePlate} />
            </Td>
            <Td className="text-center">
              <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
            </Td>
            <Td className="text-center">
              <Link href={`/citas/${a.id}`} className="inline-flex rounded-md p-1 text-brand-600 hover:bg-brand-50" aria-label={`QR de la cita ${a.code}`}>
                <QrCode className="h-4 w-4" />
              </Link>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

type SP = { mes?: string; vista?: string; q?: string; estado?: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireActiveUser();
  const staff = isStaff(user);
  const sp = await searchParams;
  const { appointments } = await getContainer();

  const today = todayISO();
  const month = monthParam(sp.mes, today);
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);
  const from = staff ? weekStart : addDays(today, -60);
  const to = staff ? weekEnd : addDays(today, 60);
  const monthFrom = `${month}-01`;
  const monthTo = addDays(`${shiftMonth(month, 1)}-01`, -1);

  const [items, cells, monthItems, requests] = await Promise.all([
    appointments.list({ from, to, limit: 2000 }),
    staff ? appointments.getAvailability(today, today) : Promise.resolve([]),
    appointments.list({ from: monthFrom, to: monthTo, limit: 2000 }),
    safeRequests(),
  ]);
  const stats = computeStats(items, today);
  const marks = marksOf(monthItems);
  const count = (s: RequestStatus) => requests.filter((r) => r.status === s).length;
  const calendar = (
    <MiniCalendar
      month={month}
      today={today}
      marks={marks}
      dayHref={(d) => `/agenda?semana=${startOfWeek(d)}`}
      prevHref={`/panel?mes=${shiftMonth(month, -1)}`}
      nextHref={`/panel?mes=${shiftMonth(month, 1)}`}
    />
  );

  if (staff) {
    const todayItems = items
      .filter((a) => a.slotDate === today && a.status !== "cancelled")
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const inYard = todayItems.filter((a) => a.status === "arrived" || a.status === "unloading").length;
    const completedToday = todayItems.filter((a) => a.status === "completed").length;
    const occupancy = occupancyRate(cells);
    const toReview = requests.filter((r) => r.status === "in_review");
    return (
      <>
        <PageHeader
          eyebrow="Vega · Centro de distribución"
          title="Panel de recepción"
          description={capitalize(formatLongDate(today))}
          actions={
            <>
              <Link href="/solicitudes?estado=in_review">
                <Button variant="outline">
                  <FileCheck2 className="h-4 w-4" /> Solicitudes por revisar
                  {toReview.length > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">{toReview.length}</span>}
                </Button>
              </Link>
              <Link href="/agenda">
                <Button>
                  <CalendarPlus className="h-4 w-4" /> Programar cita
                </Button>
              </Link>
            </>
          }
        />
        <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <StatCard label="Citas de hoy" value={stats.today} icon={<CalendarCheck2 />} tone="blue" hint="Programadas para el día" href="/agenda" />
          <StatCard label="Por revisar" value={toReview.length} icon={<Hourglass />} tone="amber" hint="Solicitudes en revisión" href="/solicitudes?estado=in_review" />
          <StatCard label="Vehículos en patio" value={inYard} icon={<Truck />} tone="violet" hint="En portería o descarga" />
          <StatCard label="Completadas hoy" value={completedToday} icon={<CheckCircle2 />} tone="green" hint="Recepciones cerradas" />
          <StatCard label="No se presentaron" value={stats.byStatus.no_show} icon={<UserX />} tone="red" hint="Semana en curso" />
        </div>

        {/* Búsqueda rápida de citas (portería / recepción) */}
        <Card className="mb-5">
          <form method="get" action="/citas" className="flex flex-wrap items-center gap-2 px-4 py-3">
            <p className="mr-2 text-sm font-bold text-slate-900">Buscar cita</p>
            <div className="w-full sm:w-64">
              <Input name="q" maxLength={40} placeholder="N° de cita, placa o conductor" icon={<Search className="h-4 w-4" />} />
            </div>
            <div className="w-[calc(50%-4px)] sm:w-44">
              <Select name="estado" defaultValue="">
                <option value="">Estados</option>
                {APPOINTMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" className="w-[calc(50%-4px)] sm:w-auto">
              <Search className="h-4 w-4" /> Buscar
            </Button>
            <ScanQrButton />
            <Link href="/citas" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-red-50 px-3 text-[13px] font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100">
              <FilterX className="h-4 w-4" /> Limpiar
            </Link>
            <a href="/api/exportar/citas" download className="inline-flex h-9 items-center gap-2 rounded-md bg-emerald-600 px-3.5 text-[13px] font-semibold text-white shadow-sm hover:bg-emerald-700 sm:ml-auto">
              <FileSpreadsheet className="h-4 w-4" /> Exportar
            </a>
          </form>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <Card className="overflow-hidden">
              <CardHeader title="Llegadas programadas para hoy" subtitle={`${todayItems.length} cita(s) ordenadas por horario`} actions={<CardLink href="/agenda">Ver agenda</CardLink>} />
              {todayItems.length === 0 ? (
                <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Sin citas para hoy" description="Las citas programadas para hoy aparecerán aquí." />
              ) : (
                <UpcomingTable items={todayItems} showDate={false} showCompany />
              )}
            </Card>
            <Card className="overflow-hidden">
              <CardHeader
                title="Solicitudes por revisar"
                subtitle="Validación documentaria pendiente"
                icon={<TriangleAlert className="h-4 w-4 text-amber-500" />}
                actions={<CardLink href="/solicitudes">Ver todas</CardLink>}
              />
              {toReview.length === 0 ? (
                <EmptyState icon={<FileCheck2 className="h-5 w-5" />} title="Todo al día" description="No hay solicitudes pendientes de revisión." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {toReview.slice(0, 8).map((r) => (
                    <li key={r.id}>
                      <Link href={`/solicitudes/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50">
                        <span className="font-mono text-[13px] font-semibold text-brand-700">{r.code}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-900">{r.companyName}</span>
                        <span className="text-xs text-slate-500">{r.docs.total} documentos</span>
                        <span className="text-xs text-slate-400">{formatDateTime(r.submittedAt ?? r.createdAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Calendario de citas" subtitle="Clic en un día para abrir la agenda" />
              <div className="p-4">{calendar}</div>
            </Card>
            <Card>
              <CardHeader title="Ocupación de hoy" subtitle="Espacios reservados sobre el total" icon={<PackageOpen className="h-4 w-4" />} />
              <div className="p-5">
                <div className="flex items-end justify-between">
                  <p className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">{occupancy}%</p>
                  <p className="text-xs text-slate-500">{cells.length} espacios</p>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${occupancy}%` }} />
                </div>
              </div>
            </Card>
            <Card>
              <CardHeader title="Citas por estado" subtitle="Semana en curso" />
              <StatusBreakdown stats={stats} />
            </Card>
          </div>
        </div>
      </>
    );
  }

  /* ------------------------------------------------------------------ Proveedor · Portal de citas */
  const vista = sp.vista === "solicitudes" || sp.vista === "borradores" ? sp.vista : "citas";
  const q = (sp.q ?? "").replace(/[^\p{L}\p{N} .\-]/gu, "").slice(0, 40);
  const isReq = vista !== "citas";
  const apptStatus = !isReq && APPOINTMENT_STATUSES.includes(sp.estado as AppointmentStatus) ? (sp.estado as AppointmentStatus) : undefined;
  const reqStatus = isReq && REQUEST_STATUSES.includes(sp.estado as RequestStatus) ? (sp.estado as RequestStatus) : undefined;
  const filtered = Boolean(q || sp.estado);

  const [tableAppts, tableReqs] = await Promise.all([
    !isReq ? (filtered ? appointments.list({ from, to, status: apptStatus, search: q || undefined, limit: 500 }) : Promise.resolve(items)) : Promise.resolve([]),
    isReq ? (filtered ? listRequests({ status: reqStatus, q }).catch(() => []) : Promise.resolve(requests)) : Promise.resolve([]),
  ]);
  const reqRows = vista === "borradores" ? tableReqs.filter((r) => r.status === "draft") : tableReqs.filter((r) => r.status !== "draft");
  const apptRows = [...tableAppts].sort((x, y) => y.slotDate.localeCompare(x.slotDate) || y.startTime.localeCompare(x.startTime));
  const exportHref = `/api/exportar/${isReq ? "solicitudes" : "citas"}?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.estado ? { estado: sp.estado } : {}) })}`;
  const tabs = [
    { id: "citas", label: "Mis citas generadas" },
    { id: "solicitudes", label: "Solicitudes de cita" },
    { id: "borradores", label: "Borrador de solicitudes" },
  ];
  const upcomingFrom = stats.upcoming[0]?.slotDate;
  const upcomingTo = stats.upcoming[stats.upcoming.length - 1]?.slotDate;

  return (
    <>
      <PageHeader
        eyebrow={<span className="font-semibold text-brand-600">Portal de citas</span>}
        title="Citas"
        description={capitalize(formatLongDate(today))}
        actions={
          <Link href="/solicitudes/nueva">
            <Button size="lg">
              <FilePlus2 className="h-4 w-4" /> Nueva solicitud
            </Button>
          </Link>
        }
      />

      {/* Indicadores */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Aprobadas" value={count("approved")} icon={<CheckCircle2 />} tone="green" hint="Listas para elegir cupo" href="/solicitudes?estado=approved" />
        <StatCard label="Citas programadas" value={stats.upcoming.length} icon={<CalendarCheck2 />} tone="blue" hint="Próximas o en curso" href="/citas" />
        <StatCard label="En revisión" value={count("in_review")} icon={<Hourglass />} tone="amber" hint="Validación de Vega" href="/solicitudes?estado=in_review" />
        <StatCard label="Observadas" value={count("observed")} icon={<TriangleAlert />} tone="red" hint="Requieren corrección" href="/solicitudes?estado=observed" />
      </div>

      {/* Pasos del proceso */}
      <Card className="mb-5 p-4 sm:p-5">
        <p className="mb-3 text-sm font-bold text-slate-900">¿En qué paso están sus solicitudes?</p>
        <ProcessSteps requests={requests} />
      </Card>

      {/* Mis citas + calendario */}
      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-slate-900">
              Mis citas{upcomingFrom && <span className="font-medium text-slate-500"> · {formatShortDate(upcomingFrom)} – {formatShortDate(upcomingTo!)}</span>}
            </p>
            <CardLink href="/citas">Ver todas</CardLink>
          </div>
          <AppointmentTiles items={stats.upcoming.slice(0, 12)} />
        </Card>
        <Card className="p-4 sm:p-5">
          <p className="mb-2 text-sm font-bold text-slate-900">Calendario de citas</p>
          {calendar}
        </Card>
      </div>

      {/* Listados con filtros */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 pt-4">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/panel?vista=${t.id}`}
              scroll={false}
              className={cn(
                "mb-3 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition",
                vista === t.id ? "bg-brand-600 text-white shadow-sm" : "bg-white text-brand-700 ring-1 ring-brand-300 hover:bg-brand-50",
              )}
            >
              {t.label}
            </Link>
          ))}
          <a
            href={exportHref}
            download
            className="mb-3 ml-auto inline-flex h-9 items-center gap-2 rounded-md bg-emerald-600 px-3.5 text-[13px] font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" /> Exportar
          </a>
        </div>
        <form method="get" action="/panel" className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
          <input type="hidden" name="vista" value={vista} />
          <div className="w-full sm:w-56">
            <Input name="q" defaultValue={q} maxLength={40} placeholder={isReq ? "N° de solicitud u OC" : "N° de cita, placa o conductor"} icon={<Search className="h-4 w-4" />} />
          </div>
          <div className="w-[calc(50%-4px)] sm:w-48">
            <Select name="estado" defaultValue={sp.estado ?? ""}>
              <option value="">Estados</option>
              {isReq
                ? REQUEST_STATUSES.filter((st) => (vista === "borradores" ? st === "draft" : st !== "draft")).map((st) => (
                    <option key={st} value={st}>
                      {REQUEST_STATUS_META[st].label}
                    </option>
                  ))
                : APPOINTMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
            </Select>
          </div>
          <Button type="submit" className="w-[calc(50%-4px)] sm:w-auto">
            <Search className="h-4 w-4" /> Buscar
          </Button>
          <ScanQrButton />
          {filtered && (
            <Link href={`/panel?vista=${vista}`} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-red-50 px-3 text-[13px] font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100">
              <FilterX className="h-4 w-4" /> Limpiar
            </Link>
          )}
        </form>
        {isReq ? <RequestsTable items={reqRows} /> : <SupplierAppointmentsTable items={apptRows} />}
      </Card>
    </>
  );
}
