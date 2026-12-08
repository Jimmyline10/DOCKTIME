import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCircle2, ClipboardList } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { listApprovedRequests } from "@/modules/requests/server/queries";
import { WeekBoard } from "@/modules/appointments/presentation/components/week-board";
import type { BoardData, StaffAppointmentSummary } from "@/modules/appointments/presentation/components/board-types";
import { addDays, isISODate, isoWeekday, startOfWeek, todayISO, weekDates } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ semana?: string; solicitud?: string }> }) {
  const user = await requireActiveUser();
  const { semana, solicitud } = await searchParams;
  const { appointments, catalog, companies } = await getContainer();
  const staff = isStaff(user);

  const today = todayISO();
  const weekStart = startOfWeek(isISODate(semana) ? semana : today);
  const weekEnd = addDays(weekStart, 6);

  const [docks, slots, categories, settings, cells, list, companyOptions, approved] = await Promise.all([
    catalog.docks(),
    catalog.timeSlots(),
    catalog.categories(),
    catalog.settings(),
    appointments.getAvailability(weekStart, weekEnd),
    staff ? appointments.list({ from: weekStart, to: weekEnd, limit: 1000 }) : Promise.resolve([]),
    staff ? companies.activeOptions() : Promise.resolve([]),
    staff ? Promise.resolve([]) : listApprovedRequests().catch(() => []),
  ]);
  const active = approved.find((r) => r.id === solicitud) ?? null;

  const summaries: Record<string, StaffAppointmentSummary> = {};
  for (const a of list) {
    if (a.status === "cancelled") continue;
    summaries[a.id] = {
      id: a.id,
      code: a.code,
      companyName: a.companyName ?? "—",
      palletsQty: a.palletsQty,
      status: a.status,
      vehiclePlate: a.vehiclePlate,
    };
  }

  const data: BoardData = {
    mode: staff ? "staff" : "supplier",
    weekStart,
    today,
    days: weekDates(weekStart).filter((d) => settings.workingDays.includes(isoWeekday(d))),
    docks: docks.map((d) => ({ id: d.id, code: d.code, name: d.name })),
    slots: slots.map((s) => ({ id: s.id, startTime: s.startTime, endTime: s.endTime })),
    cells,
    appointments: summaries,
    booking: {
      company: user.company ? { id: user.company.id, businessName: user.company.businessName, ruc: user.company.ruc } : null,
      companies: companyOptions,
      categories: categories.map((c) => c.name),
      maxFileMb: settings.maxFileMb,
    },
    requests: approved,
    activeRequestId: active?.id ?? null,
  };

  return (
    <>
      <PageHeader
        icon={<CalendarDays className="h-6 w-6" />}
        title={staff ? "Agenda semanal de recepción" : "Agenda de citas disponibles"}
        description={
          staff
            ? "Haga clic en un espacio libre para programar o bloquear. Haga clic en una cita para ver su detalle."
            : `Elija un espacio libre para su solicitud aprobada. Reserve con al menos ${settings.minHoursAhead} h de anticipación.`
        }
      />
      {!staff &&
        (approved.length > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <p className="min-w-0 flex-1">
              {active ? (
                <>
                  Eligiendo cupo para la solicitud <b className="font-mono">{active.code}</b> (OC {active.purchaseOrder}). Haga clic en un espacio libre.
                </>
              ) : (
                <>
                  Tiene <b>{approved.length}</b> solicitud(es) aprobada(s) lista(s) para elegir cupo. Haga clic en un espacio libre.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
            <ClipboardList className="h-5 w-5 shrink-0 text-amber-600" />
            <p className="min-w-0 flex-1">Para reservar un cupo primero necesita una solicitud con documentación aprobada por Vega.</p>
            <Link href="/solicitudes" className="font-semibold text-amber-900 underline underline-offset-2">
              Ir a mis solicitudes
            </Link>
          </div>
        ))}
      <WeekBoard data={data} />
    </>
  );
}
