import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  LayoutDashboard,
  Package,
  PackageOpen,
  Truck,
  UserX,
} from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { computeStats } from "@/modules/appointments/domain/stats";
import { occupancyRate } from "@/modules/appointments/domain/availability";
import { StatusBadge } from "@/modules/appointments/presentation/components/status-badge";
import { addDays, formatLongDate, formatShortDate, formatTime, startOfWeek, todayISO } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Panel principal" };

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
    return (
      <>
        <PageHeader
          icon={<LayoutDashboard className="h-6 w-6" />}
          title="Panel de recepción"
          description={`Resumen operativo · ${formatLongDate(today)}`}
          actions={
            <Link href="/agenda">
              <Button>
                <CalendarPlus className="h-4 w-4" /> Programar proveedor
              </Button>
            </Link>
          }
        />
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Citas hoy" value={stats.today} icon={<CalendarCheck2 className="h-5 w-5" />} tone="blue" hint="Programadas para el día" />
          <StatCard label="En patio" value={inYard} icon={<Truck className="h-5 w-5" />} tone="amber" hint="En portería o descarga" />
          <StatCard label="Completadas hoy" value={completedToday} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
          <StatCard label="No llegó (semana)" value={stats.byStatus.no_show} icon={<UserX className="h-5 w-5" />} tone="red" />
          <StatCard label="Ocupación hoy" value={`${occupancyRate(cells)}%`} icon={<PackageOpen className="h-5 w-5" />} tone="violet" hint={`${stats.pallets} pallets en la semana`} />
        </div>

        <Card>
          <CardHeader
            icon={<Clock3 className="h-4 w-4" />}
            title="Llegadas del día"
            subtitle="Ordenadas por horario"
            actions={
              <Link href="/agenda" className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-accent-400 hover:text-accent-300">
                Ver agenda <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {todayItems.length === 0 ? (
            <EmptyState icon={<CalendarCheck2 className="h-6 w-6" />} title="Sin citas para hoy" description="Las citas programadas para hoy aparecerán aquí." />
          ) : (
            <ul className="divide-y divide-ink-700/70">
              {todayItems.map((a) => (
                <li key={a.id}>
                  <Link href={`/citas/${a.id}`} className="grid items-center gap-3 px-5 py-3 transition hover:bg-ink-800/50 sm:grid-cols-[90px_1fr_120px_110px_130px]">
                    <span className="font-mono text-sm font-bold tabular-nums text-white">
                      {formatTime(a.startTime)}
                      <span className="text-slate-500"> – {formatTime(a.endTime)}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold uppercase text-slate-100">{a.companyName}</span>
                      <span className="text-xs text-slate-500">
                        {a.code} · {a.dockName}
                      </span>
                    </span>
                    <span className="font-mono text-xs font-bold tracking-wider text-slate-300">{a.vehiclePlate}</span>
                    <span className="text-xs tabular-nums text-slate-400">{a.palletsQty ?? "—"} pallets</span>
                    <span className="sm:text-right">
                      <StatusBadge status={a.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </>
    );
  }

  return (
    <>
      <div className="surface relative mb-6 overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-40 h-60 w-60 rounded-full bg-accent-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="label-caps text-brand-400">Portal de proveedores</p>
            <h1 className="mt-1 text-2xl font-black uppercase tracking-wide text-white">Hola, {user.fullName.split(" ")[0]}</h1>
            <p className="mt-1 text-sm text-slate-400">
              {user.company?.businessName} · RUC {user.company?.ruc}
            </p>
          </div>
          <Link href="/agenda">
            <Button size="lg">
              <CalendarPlus className="h-4 w-4" /> Programar nueva cita
            </Button>
          </Link>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Próximas citas" value={stats.upcoming.length} icon={<CalendarCheck2 className="h-5 w-5" />} tone="blue" />
        <StatCard label="Completadas" value={stats.byStatus.completed} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" hint="Últimos 60 días" />
        <StatCard label="No llegó" value={stats.byStatus.no_show} icon={<UserX className="h-5 w-5" />} tone="red" hint="Últimos 60 días" />
        <StatCard label="Pallets programados" value={stats.pallets} icon={<Package className="h-5 w-5" />} tone="violet" />
      </div>

      <Card>
        <CardHeader
          icon={<Clock3 className="h-4 w-4" />}
          title="Próximas citas"
          actions={
            <Link href="/citas" className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-accent-400 hover:text-accent-300">
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {stats.upcoming.length === 0 ? (
          <EmptyState
            icon={<CalendarPlus className="h-6 w-6" />}
            title="No tiene citas programadas"
            description="Revise la agenda y reserve un espacio disponible para su próxima entrega."
            action={
              <Link href="/agenda">
                <Button variant="accent">Ver espacios disponibles</Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-ink-700/70">
            {stats.upcoming.map((a) => (
              <li key={a.id}>
                <Link href={`/citas/${a.id}`} className="grid items-center gap-3 px-5 py-3 transition hover:bg-ink-800/50 sm:grid-cols-[120px_120px_1fr_120px_130px]">
                  <span className="text-sm font-bold tabular-nums text-white">{formatShortDate(a.slotDate)}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-300">
                    {formatTime(a.startTime)} – {formatTime(a.endTime)}
                  </span>
                  <span className="text-xs uppercase text-slate-400">
                    {a.code} · {a.dockName}
                  </span>
                  <span className="font-mono text-xs font-bold tracking-wider text-slate-300">{a.vehiclePlate}</span>
                  <span className="sm:text-right">
                    <StatusBadge status={a.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
