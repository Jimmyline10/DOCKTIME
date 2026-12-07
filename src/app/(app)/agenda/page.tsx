import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { WeekBoard } from "@/modules/appointments/presentation/components/week-board";
import type { BoardData, StaffAppointmentSummary } from "@/modules/appointments/presentation/components/board-types";
import { addDays, isISODate, isoWeekday, startOfWeek, todayISO, weekDates } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { PageHeader } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const user = await requireActiveUser();
  const { semana } = await searchParams;
  const { appointments, catalog, companies } = await getContainer();
  const staff = isStaff(user);

  const today = todayISO();
  const weekStart = startOfWeek(isISODate(semana) ? semana : today);
  const weekEnd = addDays(weekStart, 6);

  const [docks, slots, categories, settings, cells, list, companyOptions] = await Promise.all([
    catalog.docks(),
    catalog.timeSlots(),
    catalog.categories(),
    catalog.settings(),
    appointments.getAvailability(weekStart, weekEnd),
    staff ? appointments.list({ from: weekStart, to: weekEnd, limit: 1000 }) : Promise.resolve([]),
    staff ? companies.activeOptions() : Promise.resolve([]),
  ]);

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
  };

  return (
    <>
      <PageHeader
        icon={<CalendarDays className="h-6 w-6" />}
        title={staff ? "Agenda semanal de recepción" : "Agenda de citas disponibles"}
        description={
          staff
            ? "Haga clic en un espacio libre para programar o bloquear. Haga clic en una cita para ver su detalle."
            : `Seleccione un espacio disponible para solicitar su cita. Reserve con al menos ${settings.minHoursAhead} h de anticipación.`
        }
      />
      <WeekBoard data={data} />
    </>
  );
}
