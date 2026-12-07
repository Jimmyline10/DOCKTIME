import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Package,
  PackageOpen,
  Truck,
  UserX,
} from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { APPOINTMENT_STATUSES, STATUS_META, type Appointment } from "@/modules/appointments/domain/appointment";
import { computeStats, type AppointmentStats } from "@/modules/appointments/domain/stats";
import { occupancyRate } from "@/modules/appointments/domain/availability";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { addDays, formatLongDate, formatShortDate, formatTime, startOfWeek, todayISO } from "@/shared/lib/dates";
import { capitalize, cn } from "@/shared/lib/utils";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Card, CardHeader, DataItem, DOTS, EmptyState, PageHeader, StatCard, Table, Td, Th } from "@/shared/ui/primitives";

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
  return <span className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800">{value}</span>;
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
              <Link href={`/citas/${a.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">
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

export default async function DashboardPage() {
  const user = await requireActiveUser();
  const staff = isStaff(user);
  const { appointments } = await getContainer();

  const today = todayISO();
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);
  const from = staff ? weekStart : addDays(today, -60);
  const to = staff ? weekEnd : addDays(today, 60);

  const [items, cells] = await Promise.all([
    appointments.list({ from, to, limit: 2000 }),
    staff ? appointments.getAvailability(today, today) : Promise.resolve([]),
  ]);
  const stats = computeStats(items, today);
  const todayItems = items
    .filter((a) => a.slotDate === today && a.status !== "cancelled")
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const inYard = todayItems.filter((a) => a.status === "arrived" || a.status === "unloading").length;
  const completedToday = todayItems.filter((a) => a.status === "completed").length;

  if (staff) {
    const occupancy = occupancyRate(cells);
    return (
      <>
        <PageHeader
          title="Panel de recepción"
          description={capitalize(formatLongDate(today))}
          actions={
            <>
              <Link href="/citas">
                <Button variant="outline">
                  <ClipboardList className="h-4 w-4" /> Registro de citas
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
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Citas de hoy" value={stats.today} icon={<CalendarCheck2 />} tone="blue" hint="Programadas para el día" />
          <StatCard label="Vehículos en patio" value={inYard} icon={<Truck />} tone="amber" hint="En portería o descarga" />
          <StatCard label="Recepciones completadas" value={completedToday} icon={<CheckCircle2 />} tone="green" hint="Hoy" />
          <StatCard label="No se presentaron" value={stats.byStatus.no_show} icon={<UserX />} tone="red" hint="Semana en curso" />
          <StatCard label="Ocupación de andenes" value={`${occupancy}%`} icon={<PackageOpen />} tone="violet" hint={`${stats.pallets} pallets en la semana`} />
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="overflow-hidden">
            <CardHeader title="Llegadas programadas para hoy" subtitle={`${todayItems.length} cita(s) ordenadas por horario`} actions={<CardLink href="/agenda">Ver agenda</CardLink>} />
            {todayItems.length === 0 ? (
              <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Sin citas para hoy" description="Las citas programadas para hoy aparecerán aquí." />
            ) : (
              <UpcomingTable items={todayItems} showDate={false} showCompany />
            )}
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Ocupación de hoy" subtitle="Espacios reservados sobre el total disponible" />
              <div className="p-5">
                <div className="flex items-end justify-between">
                  <p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{occupancy}%</p>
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

  return (
    <>
      <PageHeader
        eyebrow="Portal de proveedores"
        title={`Bienvenido, ${user.fullName.split(" ")[0]}`}
        description={`${user.company?.businessName ?? ""} · RUC ${user.company?.ruc ?? "—"}`}
        actions={
          <Link href="/agenda">
            <Button>
              <CalendarPlus className="h-4 w-4" /> Solicitar nueva cita
            </Button>
          </Link>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Próximas citas" value={stats.upcoming.length} icon={<CalendarCheck2 />} tone="blue" hint="Programadas o en curso" />
        <StatCard label="Recepciones completadas" value={stats.byStatus.completed} icon={<CheckCircle2 />} tone="green" hint="Últimos 60 días" />
        <StatCard label="No se presentaron" value={stats.byStatus.no_show} icon={<UserX />} tone="red" hint="Últimos 60 días" />
        <StatCard label="Pallets programados" value={stats.pallets} icon={<Package />} tone="violet" hint="Últimos 60 días y próximos" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <CardHeader title="Próximas citas" subtitle="Citas programadas y en curso" actions={<CardLink href="/citas">Ver todas</CardLink>} />
          {stats.upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarPlus className="h-5 w-5" />}
              title="No tiene citas programadas"
              description="Revise la agenda y reserve un espacio disponible para su próxima entrega."
              action={
                <Link href="/agenda">
                  <Button variant="outline">Ver espacios disponibles</Button>
                </Link>
              }
            />
          ) : (
            <UpcomingTable items={stats.upcoming} showDate showCompany={false} />
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Datos de la empresa" />
            <dl className="grid gap-4 p-5">
              <DataItem label="Razón social" value={user.company?.businessName} />
              <DataItem label="RUC" value={user.company?.ruc} mono />
              <DataItem label="Usuario responsable" value={user.fullName} />
            </dl>
          </Card>
          <Card>
            <CardHeader title="Historial por estado" subtitle="Últimos 60 días" />
            <StatusBreakdown stats={stats} />
          </Card>
        </div>
      </div>
    </>
  );
}
