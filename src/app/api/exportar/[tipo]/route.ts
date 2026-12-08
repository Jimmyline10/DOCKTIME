import { NextResponse, type NextRequest } from "next/server";
import { canOperate, isStaff } from "@/modules/auth/domain/user";
import { APPOINTMENT_STATUSES, STATUS_META, type AppointmentStatus } from "@/modules/appointments/domain/appointment";
import { REQUEST_STATUSES, REQUEST_STATUS_META, type RequestStatus } from "@/modules/requests/domain/catalog";
import { listRequests } from "@/modules/requests/server/queries";
import { addDays, APP_TIMEZONE, isISODate, todayISO } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { getSessionUser } from "@/shared/server/session";

/** Celda CSV segura: escapa comillas y neutraliza fórmulas (=, +, -, @) para Excel. */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
const csv = (rows: unknown[][]) => "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
const dmy = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
/** Fecha y hora de un timestamp en hora de Lima. */
const limaDateTime = (ts: string | null | undefined) =>
  ts ? new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ts)) : "";

/** Exporta citas o solicitudes visibles para el usuario (RLS) en CSV compatible con Excel. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ tipo: string }> }) {
  const user = await getSessionUser();
  if (!user || !canOperate(user)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { tipo } = await params;
  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").replace(/[^\p{L}\p{N} .\-]/gu, "").slice(0, 60);
  const staff = isStaff(user);
  const stamp = todayISO();

  let body: string;
  if (tipo === "citas") {
    const today = todayISO();
    const from = isISODate(sp.get("desde")) ? sp.get("desde")! : addDays(today, -90);
    const to = isISODate(sp.get("hasta")) ? sp.get("hasta")! : addDays(today, 90);
    const estado = sp.get("estado");
    const status = APPOINTMENT_STATUSES.includes(estado as AppointmentStatus) ? (estado as AppointmentStatus) : undefined;
    const { appointments } = await getContainer();
    const items = await appointments.list({ from, to, status, search: q || undefined, limit: 5000 });
    body = csv([
      ["N° cita", "Fecha", "Hora inicio", "Hora fin", "Estado", ...(staff ? ["Proveedor", "RUC"] : []), "Andén", "Placa", "Conductor", "DNI", "Pallets", "Categoría"],
      ...items.map((a) => [
        a.code,
        dmy(a.slotDate),
        a.startTime.slice(0, 5),
        a.endTime.slice(0, 5),
        STATUS_META[a.status].label,
        ...(staff ? [a.companyName, a.companyRuc] : []),
        a.dockName,
        a.vehiclePlate,
        a.driverName,
        a.driverDocument,
        a.palletsQty,
        a.category,
      ]),
    ]);
  } else if (tipo === "solicitudes") {
    const estado = sp.get("estado");
    const status = REQUEST_STATUSES.includes(estado as RequestStatus) ? (estado as RequestStatus) : undefined;
    const items = await listRequests({ status, q });
    body = csv([
      ["Solicitud", "Estado", ...(staff ? ["Proveedor", "RUC"] : []), "Orden de compra", "Motivo", "Categoría", "Pallets", "Documentos", "Aprobados", "Rechazados", "Registrada", "Enviada"],
      ...items.map((r) => [
        r.code,
        REQUEST_STATUS_META[r.status].label,
        ...(staff ? [r.companyName, r.ruc] : []),
        r.purchaseOrder,
        r.motive,
        r.category,
        r.palletsQty,
        r.docs.total,
        r.docs.approved,
        r.docs.rejected,
        limaDateTime(r.createdAt),
        limaDateTime(r.submittedAt),
      ]),
    ]);
  } else {
    return NextResponse.json({ error: "Tipo no válido" }, { status: 404 });
  }

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="VegaConnect-${tipo}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
