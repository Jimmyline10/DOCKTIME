import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, ClipboardList, FilePlus2, Hourglass, Search, TriangleAlert, X } from "lucide-react";
import { isStaff } from "@/modules/auth/domain/user";
import { REQUEST_STATUSES, REQUEST_STATUS_META, type RequestStatus } from "@/modules/requests/domain/catalog";
import { listRequests } from "@/modules/requests/server/queries";
import { formatDateTime } from "@/shared/lib/dates";
import { cn } from "@/shared/lib/utils";
import { requireActiveUser } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/form";
import { Alert, Badge, Card, EmptyState, PageHeader, StatCard, Table, Td, Th } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Solicitudes" };

type SP = { estado?: string; q?: string };

export default async function RequestsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireActiveUser();
  const staff = isStaff(user);
  const sp = await searchParams;
  const status = REQUEST_STATUSES.includes(sp.estado as RequestStatus) ? (sp.estado as RequestStatus) : undefined;
  const q = (sp.q ?? "").slice(0, 40);

  let all: Awaited<ReturnType<typeof listRequests>> = [];
  let unavailable = false;
  try {
    all = await listRequests({ q });
  } catch {
    unavailable = true;
  }
  const items = status ? all.filter((r) => r.status === status) : all;
  const count = (s: RequestStatus) => all.filter((r) => r.status === s).length;

  const href = (estado?: string) => {
    const p = new URLSearchParams();
    if (estado) p.set("estado", estado);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/solicitudes?${s}` : "/solicitudes";
  };

  return (
    <>
      <PageHeader
        title={staff ? "Solicitudes de ingreso" : "Mis solicitudes"}
        description={
          staff
            ? "Valide la documentación de los proveedores. Al aprobar, el proveedor podrá elegir su cupo en la agenda."
            : "Registre su entrega y documentos. Cuando Vega apruebe la solicitud podrá elegir su cupo y obtener su código QR."
        }
        actions={
          !staff && (
            <Link href="/solicitudes/nueva">
              <Button>
                <FilePlus2 className="h-4 w-4" /> Nueva solicitud
              </Button>
            </Link>
          )
        }
      />

      {unavailable && (
        <Alert tone="amber" className="mb-4">
          El módulo de solicitudes aún no está habilitado en la base de datos (falta aplicar la migración 0006). Comuníquese con el administrador.
        </Alert>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={staff ? "Por revisar" : "En revisión"} value={count("in_review")} icon={<Hourglass />} tone="amber" hint="Validación documentaria" />
        <StatCard label="Observadas" value={count("observed")} icon={<TriangleAlert />} tone="red" hint="Requieren corrección" />
        <StatCard label="Aprobadas" value={count("approved")} icon={<CheckCircle2 />} tone="green" hint="Listas para elegir cupo" />
        <StatCard label="Con cita" value={count("scheduled")} icon={<CalendarCheck />} tone="blue" hint="Cupo reservado" />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/60 px-5 py-3">
          <nav className="flex flex-wrap gap-1.5">
            <Link
              href={href()}
              className={cn("rounded-full px-3 py-1 text-xs font-semibold", !status ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100")}
            >
              Todas · {all.length}
            </Link>
            {REQUEST_STATUSES.map((s) => (
              <Link
                key={s}
                href={href(s)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  status === s ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100",
                )}
              >
                {REQUEST_STATUS_META[s].label} · {count(s)}
              </Link>
            ))}
          </nav>
          <form method="get" className="ml-auto flex items-center gap-2">
            {status && <input type="hidden" name="estado" value={status} />}
            <div className="w-64">
              <Input name="q" defaultValue={q} maxLength={40} placeholder="Código u orden de compra" icon={<Search className="h-4 w-4" />} />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Buscar
            </Button>
            {q && (
              <Link href={href(status)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Limpiar búsqueda">
                <X className="h-4 w-4" />
              </Link>
            )}
          </form>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title={all.length === 0 ? "Aún no hay solicitudes" : "Sin resultados"}
            description={
              all.length === 0
                ? staff
                  ? "Las solicitudes enviadas por los proveedores aparecerán aquí."
                  : "Cree su primera solicitud para programar una entrega en Vega."
                : "Pruebe con otro filtro o término de búsqueda."
            }
            action={
              !staff && all.length === 0 ? (
                <Link href="/solicitudes/nueva">
                  <Button>
                    <FilePlus2 className="h-4 w-4" /> Nueva solicitud
                  </Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Solicitud</Th>
                {staff && <Th>Proveedor</Th>}
                <Th>Orden de compra</Th>
                <Th>Motivo / categoría</Th>
                <Th>Documentos</Th>
                <Th>Estado</Th>
                <Th>Actualizado</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => {
                const meta = REQUEST_STATUS_META[r.status];
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <Td>
                      <Link href={`/solicitudes/${r.id}`} className="font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                        {r.code}
                      </Link>
                    </Td>
                    {staff && (
                      <Td>
                        <p className="font-medium text-slate-900">{r.companyName}</p>
                        <p className="font-mono text-xs text-slate-500">RUC {r.ruc}</p>
                      </Td>
                    )}
                    <Td className="font-mono">{r.purchaseOrder}</Td>
                    <Td>
                      <p>{r.motive}</p>
                      <p className="text-xs text-slate-500">{r.category}</p>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-700">{r.docs.total}</span>
                        {r.docs.approved > 0 && <span className="text-emerald-700">✓ {r.docs.approved}</span>}
                        {r.docs.rejected > 0 && <span className="text-red-700">✕ {r.docs.rejected}</span>}
                        {r.docs.inReview > 0 && <span className="text-amber-700">● {r.docs.inReview}</span>}
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(r.submittedAt ?? r.createdAt)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
