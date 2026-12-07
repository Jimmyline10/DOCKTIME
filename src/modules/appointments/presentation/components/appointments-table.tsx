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
        icon={<ClipboardList className="h-6 w-6" />}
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
          <Th>Espacio</Th>
          {showCompany && <Th>Proveedor</Th>}
          <Th>Placa</Th>
          <Th>Conductor</Th>
          <Th className="text-right">Pallets</Th>
          <Th>Estado</Th>
          <Th />
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id} className="transition hover:bg-ink-800/50">
            <Td className="font-mono text-xs font-bold text-white">{a.code}</Td>
            <Td className="tabular-nums">{formatShortDate(a.slotDate)}</Td>
            <Td className="font-mono text-xs tabular-nums">
              {formatTime(a.startTime)} – {formatTime(a.endTime)}
            </Td>
            <Td className="text-xs font-semibold uppercase">{a.dockName}</Td>
            {showCompany && (
              <Td>
                <p className="max-w-[220px] truncate text-xs font-bold uppercase text-slate-100">{a.companyName}</p>
                <p className="text-[11px] text-slate-500">RUC {a.companyRuc}</p>
              </Td>
            )}
            <Td>
              <span className="rounded bg-ink-750 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-slate-100 ring-1 ring-ink-600">
                {a.vehiclePlate}
              </span>
            </Td>
            <Td className="max-w-[180px] truncate text-xs uppercase">{a.driverName}</Td>
            <Td className="text-right tabular-nums">{a.palletsQty ?? "—"}</Td>
            <Td>
              <StatusBadge status={a.status} />
            </Td>
            <Td className="text-right">
              <Link
                href={`/citas/${a.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-accent-400 hover:text-accent-300"
              >
                Ver <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
