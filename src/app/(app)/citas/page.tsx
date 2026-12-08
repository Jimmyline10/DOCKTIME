import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, FileSpreadsheet, Filter, Search, X } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { APPOINTMENT_STATUSES, STATUS_META, type AppointmentStatus } from "@/modules/appointments/domain/appointment";
import { AppointmentsTable } from "@/modules/appointments/presentation/components/appointments-table";
import { addDays, isISODate, todayISO } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireActiveUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Input, Label, Select } from "@/shared/ui/form";
import { Card, PageHeader } from "@/shared/ui/primitives";
import { ScanQrButton } from "@/shared/ui/qr-scanner";

export const metadata: Metadata = { title: "Citas" };

type SP = { q?: string; estado?: string; desde?: string; hasta?: string; empresa?: string };

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireActiveUser();
  const sp = await searchParams;
  const staff = isStaff(user);
  const { appointments, companies } = await getContainer();

  const today = todayISO();
  const from = isISODate(sp.desde) ? sp.desde : addDays(today, -30);
  const to = isISODate(sp.hasta) ? sp.hasta : addDays(today, 60);
  const status = APPOINTMENT_STATUSES.includes(sp.estado as AppointmentStatus) ? (sp.estado as AppointmentStatus) : undefined;
  const hasFilters = Boolean(sp.q || sp.estado || sp.desde || sp.hasta || sp.empresa);

  const [items, companyOptions] = await Promise.all([
    appointments.list({ from, to, status, search: sp.q, companyId: staff ? sp.empresa || undefined : undefined }),
    staff ? companies.activeOptions() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title={staff ? "Registro de citas" : "Mis citas"}
        description={staff ? "Consulte y gestione todas las citas de recepción." : "Historial y estado de las citas de su empresa."}
        actions={
          <Link href={staff ? "/agenda" : "/solicitudes/nueva"}>
            <Button>
              <CalendarPlus className="h-4 w-4" /> {staff ? "Nueva cita" : "Nueva solicitud"}
            </Button>
          </Link>
        }
      />
      <Card className="overflow-hidden">
        <form
          method="get"
          className={`group grid items-end gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-5 md:grid-cols-2 ${staff ? "xl:grid-cols-[1.4fr_1.4fr_1fr_160px_160px_auto]" : "xl:grid-cols-[1.4fr_1fr_160px_160px_auto]"}`}
        >
          <div>
            <Label>Buscar</Label>
            <Input name="q" defaultValue={sp.q} placeholder="Código, placa o conductor" icon={<Search className="h-4 w-4" />} />
          </div>
          {/* Teléfono: el resto de filtros se despliega con "Más filtros" */}
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-100 py-2 text-[13px] font-semibold text-slate-700 sm:hidden">
            <input type="checkbox" className="mf peer sr-only" defaultChecked={hasFilters} />
            <Filter className="h-4 w-4" /> Más filtros
          </label>
          {staff && (
            <div className="hidden group-has-[.mf:checked]:block sm:block">
              <Label>Proveedor</Label>
              <Select name="empresa" defaultValue={sp.empresa ?? ""}>
                <option value="">Todos los proveedores</option>
                {companyOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="hidden group-has-[.mf:checked]:block sm:block">
            <Label>Estado</Label>
            <Select name="estado" defaultValue={status ?? ""}>
              <option value="">Todos los estados</option>
              {APPOINTMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </div>
          <div className="hidden group-has-[.mf:checked]:block sm:block">
            <Label>Desde</Label>
            <Input type="date" name="desde" defaultValue={from} />
          </div>
          <div className="hidden group-has-[.mf:checked]:block sm:block">
            <Label>Hasta</Label>
            <Input type="date" name="hasta" defaultValue={to} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">
              <Filter className="h-4 w-4" /> Filtrar
            </Button>
            {hasFilters && (
              <Link href="/citas" title="Limpiar filtros">
                <Button type="button" variant="ghost" size="icon" aria-label="Limpiar filtros">
                  <X className="h-4 w-4" />
                </Button>
              </Link>
            )}
          </div>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-2.5 text-[13px] text-slate-500">
          <span>
            <span className="font-medium text-slate-900">{items.length}</span> cita(s) encontradas
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <ScanQrButton size="sm" />
            <a
              href={`/api/exportar/citas?${new URLSearchParams({ desde: from, hasta: to, ...(status ? { estado: status } : {}), ...(sp.q ? { q: sp.q } : {}) })}`}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-[13px] font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <FileSpreadsheet className="h-4 w-4" /> Exportar
            </a>
          </div>
        </div>
        <AppointmentsTable items={items} showCompany={staff} />
      </Card>
    </>
  );
}
