import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { formatShortDate, formatTime } from "@/shared/lib/dates";
import { EmptyState, Table, Td, Th } from "@/shared/ui/primitives";
import type { Appointment } from "../../domain/appointment";
import { StatusBadge } from "./status-badge";

export function AppointmentsTable({ items, showCompany }: { items: Appointment[]; showCompany: boolean }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="h-5 w-5" />}
        title="Sin citas registradas"
        description="No se encontraron citas con los filtros seleccionados."
      />
    );
  }
  return (
    <Table>
      <thead>
        <tr>
          <Th>Código</Th>
          <Th>Fecha</Th>
          <Th>Horario</Th>
          <Th>Andén</Th>
          {showCompany && <Th>Proveedor</Th>}
          <Th>Placa</Th>
          <Th>Conductor</Th>
          <Th className="text-right">Pallets</Th>
          <Th>Estado</Th>
          <Th className="w-10" />
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id} className="transition-colors hover:bg-slate-50">
            <Td>
              <Link href={`/citas/${a.id}`} className="font-mono text-xs font-semibold text-brand-600 hover:underline">
                {a.code}
              </Link>
            </Td>
            <Td className="whitespace-nowrap tabular-nums">{formatShortDate(a.slotDate)}</Td>
            <Td className="whitespace-nowrap tabular-nums">
              {formatTime(a.startTime)} – {formatTime(a.endTime)}
            </Td>
            <Td className="whitespace-nowrap">{a.dockName}</Td>
            {showCompany && (
              <Td>
                <p className="max-w-[240px] truncate font-medium text-slate-900">{a.companyName}</p>
                <p className="text-xs text-slate-500">RUC {a.companyRuc}</p>
              </Td>
            )}
            <Td>
              <span className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800">{a.vehiclePlate}</span>
            </Td>
            <Td className="max-w-[200px] truncate">{a.driverName}</Td>
            <Td className="text-right tabular-nums">{a.palletsQty ?? "—"}</Td>
            <Td>
              <StatusBadge status={a.status} />
            </Td>
            <Td className="text-right">
              <Link
                href={`/citas/${a.id}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={`Ver cita ${a.code}`}
              >
                <ChevronRight className="h-4 w-4" />
              </Link>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
