import type { Metadata } from "next";
import { Building2, Search, UserCheck } from "lucide-react";
import { ACCOUNT_STATUS_LABEL, isAdmin } from "@/modules/auth/domain/user";
import { CompanyRowActions } from "@/modules/companies/presentation/components/company-row-actions";
import { UserStatusActions } from "@/modules/users/presentation/components/user-row-actions";
import { formatDateTime } from "@/shared/lib/dates";
import { getContainer } from "@/shared/server/container";
import { requireStaff } from "@/shared/server/session";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/form";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard, Table, Td, Th } from "@/shared/ui/primitives";

export const metadata: Metadata = { title: "Proveedores" };

const STATUS_TONE = { active: "green", pending: "amber", suspended: "red" } as const;

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireStaff();
  const { q } = await searchParams;
  const { companies, users } = await getContainer();
  const admin = isAdmin(user);

  const [list, pending] = await Promise.all([companies.list(q), users.list(user, { role: "supplier", status: "pending" })]);
  const active = list.filter((c) => c.status === "active").length;

  return (
    <>
      <PageHeader icon={<Building2 className="h-6 w-6" />} title="Proveedores" description="Empresas registradas en el portal y solicitudes de acceso." />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Empresas registradas" value={list.length} tone="blue" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Habilitadas" value={active} tone="green" />
        <StatCard label="Solicitudes pendientes" value={pending.length} tone="amber" icon={<UserCheck className="h-5 w-5" />} />
      </div>

      {pending.length > 0 && (
        <Card className="mb-6 border-amber-500/30">
          <CardHeader
            icon={<UserCheck className="h-4 w-4" />}
            title="Usuarios pendientes de aprobación"
            subtitle="Usuarios que se registraron con el RUC de una empresa existente"
          />
          <Table>
            <thead>
              <tr>
                <Th>Usuario</Th>
                <Th>Empresa</Th>
                <Th>Teléfono</Th>
                <Th>Solicitado</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {pending.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <p className="text-sm font-bold uppercase text-slate-100">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </Td>
                  <Td>
                    <p className="text-xs font-bold uppercase">{u.companyName}</p>
                    <p className="text-[11px] text-slate-500">RUC {u.companyRuc}</p>
                  </Td>
                  <Td className="text-xs">{u.phone ?? "—"}</Td>
                  <Td className="text-xs tabular-nums">{formatDateTime(u.createdAt)}</Td>
                  <Td className="text-right">{admin && <UserStatusActions id={u.id} status={u.status} />}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Directorio de empresas"
          subtitle={`${list.length} resultado(s)`}
          actions={
            <form method="get" className="flex gap-2">
              <Input name="q" defaultValue={q} placeholder="Razón social o RUC" icon={<Search className="h-4 w-4" />} className="w-64" />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </form>
          }
        />
        {list.length === 0 ? (
          <EmptyState icon={<Building2 className="h-6 w-6" />} title="Sin empresas" description="Aún no hay proveedores registrados." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Razón social</Th>
                <Th>RUC</Th>
                <Th>Contacto</Th>
                <Th className="text-center">Usuarios</Th>
                <Th className="text-center">Citas</Th>
                <Th>Estado</Th>
                <Th>Registro</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-ink-800/50">
                  <Td>
                    <p className="text-sm font-bold uppercase text-slate-100">{c.businessName}</p>
                    {c.tradeName && <p className="text-xs text-slate-500">{c.tradeName}</p>}
                  </Td>
                  <Td className="font-mono text-xs">{c.ruc}</Td>
                  <Td className="text-xs">{c.phone ?? c.address ?? "—"}</Td>
                  <Td className="text-center tabular-nums">{c.usersCount}</Td>
                  <Td className="text-center tabular-nums">{c.appointmentsCount}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[c.status]}>{ACCOUNT_STATUS_LABEL[c.status]}</Badge>
                  </Td>
                  <Td className="text-xs tabular-nums">{formatDateTime(c.createdAt)}</Td>
                  <Td className="text-right">
                    <CompanyRowActions id={c.id} status={c.status} canEdit={admin} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
